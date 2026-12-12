"use server";

import { randomUUID } from "node:crypto";
import { revalidateTag, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { isJpeg, MAX_PHOTOS, parseProduct, slugify } from "@/lib/product";
import type { ActionState } from "../../action-form";

const ok = { error: "" };
const uuid = (value: unknown) => z.uuid().parse(value);
const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024; // photos arrive already resized

export async function saveProduct(id: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const { data, error } = parseProduct(form);
  if (!data) return { error: error! };
  const { variants, slug, colour_hex, ...fields } = data;
  const wanted = slugify(slug) || slugify(data.name) || "kurti";
  const row = { ...fields, slug: wanted, colour_hex: colour_hex ?? null };
  const slugTaken = { error: "Another product already uses that web address. Change it and save again." };

  const newVariants = (productId: string) =>
    variants.flatMap((v, position) => (v.id ? [] : [{ product_id: productId, size: v.size, stock: v.stock, position }]));

  if (id === null) {
    let created = await db.from("products").insert(row).select("id").single();
    // two kurtis with one name: only an address we made up ourselves gets a suffix
    if (created.error?.code === "23505" && !slug) {
      created = await db.from("products").insert({ ...row, slug: `${wanted}-${randomUUID().slice(0, 4)}` }).select("id").single();
    }
    if (created.error) return created.error.code === "23505" ? slugTaken : { error: `Could not save: ${created.error.message}` };
    const productId: string = created.data.id;
    const sizes = await db.from("product_variants").insert(newVariants(productId).map((v) => ({ ...v })));
    if (sizes.error) {
      await db.from("products").delete().eq("id", productId); // so saving again doesn't make a second copy
      return { error: `Could not save the sizes: ${sizes.error.message}` };
    }
    updateTag("shop");
    redirect(`/admin/products/${productId}?saved=new`);
  }

  uuid(id);
  const stockChanged = (size: string) => ({ error: `Stock for size ${size} changed while this page was open, perhaps by a sale. Reload the page, then enter it again.` });
  const stored = await db.from("product_variants").select("id, size, stock").eq("product_id", id);
  if (stored.error) return { error: `Could not save: ${stored.error.message}` };
  const current = new Map(stored.data.map((v) => [v.id as string, v]));
  // said before anything is written
  const sold = variants.find((v) => v.id && v.stock !== v.was && current.has(v.id) && current.get(v.id)!.stock !== v.was);
  if (sold) return stockChanged(sold.size);

  const updated = await db.from("products").update(row).eq("id", id).select("id");
  if (updated.error) return updated.error.code === "23505" ? slugTaken : { error: `Could not save: ${updated.error.message}` };
  if (!updated.data.length) return { error: "This product no longer exists." };

  // part of the save went through: the shop must show it, without reloading this form and losing the message
  const partly = (result: ActionState) => {
    revalidateTag("shop", "max");
    return result;
  };
  const failed = (message: string) => partly({ error: `The details were saved, but not all sizes: ${message}` });
  // removed sizes go first, so their names are free to use again
  const kept = variants.flatMap((v) => (v.id ? [v.id] : []));
  let removal = db.from("product_variants").delete().eq("product_id", id);
  if (kept.length) removal = removal.not("id", "in", `(${kept.join(",")})`);
  const removed = await removal;
  if (removed.error) return failed(removed.error.message);

  // names can be passed along (M to L, L to XL), so renamed sizes step aside first
  for (const v of variants) {
    if (!v.id || !current.has(v.id) || current.get(v.id)!.size === v.size) continue;
    const result = await db.from("product_variants").update({ size: `~${v.id}` }).eq("id", v.id).eq("product_id", id);
    if (result.error) return failed(result.error.message);
  }
  for (const [position, v] of variants.entries()) {
    if (!v.id) continue;
    const result = await db.from("product_variants").update({ size: v.size, position }).eq("id", v.id).eq("product_id", id);
    if (result.error) return failed(result.error.message);
    // stock is written only if the owner changed it, and only if no sale has moved it since
    if (v.stock === v.was || v.was === undefined) continue;
    const stock = await db.from("product_variants").update({ stock: v.stock }).eq("id", v.id).eq("product_id", id).eq("stock", v.was).select("id");
    if (stock.error) return failed(stock.error.message);
    if (!stock.data.length) return partly(stockChanged(v.size));
  }
  const added = newVariants(id);
  if (added.length) {
    const result = await db.from("product_variants").insert(added);
    if (result.error) return failed(result.error.message);
  }
  updateTag("shop");
  redirect(`/admin/products/${id}?saved=1`);
}

/** A copy to start a similar kurti from (another colour, say): a hidden draft with the same details and sizes but no stock and no photos. */
export async function duplicateProduct(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const source = await db.from("products").select("name, slug, description, fabric, care, fit_notes, category_id, colour_name, colour_hex, price, compare_at_price, size_chart, cod_available, product_variants(size, position)").eq("id", uuid(id)).single();
  if (source.error) return { error: `Could not copy it: ${source.error.message}` };
  const { product_variants: sizes, name, slug, ...fields } = source.data;
  // the photos are not copied: a file shared by two products would vanish from both when one removes it
  const made = await db.from("products").insert({ ...fields, name: `${name} (copy)`.slice(0, 120), slug: `${slug}-copy-${randomUUID().slice(0, 4)}`.slice(0, 80), is_active: false }).select("id").single();
  if (made.error) return { error: `Could not copy it: ${made.error.message}` };
  const copied = await db.from("product_variants").insert((sizes as { size: string; position: number }[]).map((v) => ({ product_id: made.data.id, size: v.size, position: v.position, stock: 0 })));
  if (copied.error) {
    await db.from("products").delete().eq("id", made.data.id);
    return { error: `Could not copy the sizes: ${copied.error.message}` };
  }
  updateTag("shop");
  redirect(`/admin/products/${made.data.id}?saved=copy`);
}

/** The bulk Show / Hide buttons on the products list. */
async function bulkActive(form: FormData, active: boolean) {
  const db = await requireAdmin();
  const ids = z.array(z.uuid()).max(200).parse(form.getAll("ids"));
  if (!ids.length) return;
  const result = await db.from("products").update({ is_active: active }).in("id", ids);
  if (result.error) throw new Error(`Could not change them: ${result.error.message}`);
  updateTag("shop");
}
export const bulkShow = async (form: FormData) => bulkActive(form, true);
export const bulkHide = async (form: FormData) => bulkActive(form, false);

export async function setActive(id: string, active: boolean): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("products").update({ is_active: active === true }).eq("id", uuid(id));
  if (result.error) return { error: `Could not change it: ${result.error.message}` };
  updateTag("shop");
  return ok;
}

export async function addPhoto(productId: string, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  uuid(productId);
  const file = form.get("photo");
  if (!(file instanceof File) || file.type !== "image/jpeg" || !(await isJpeg(file))) return { error: "That file is not a photo we can use." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is too large." };

  const existing = await db.from("product_images").select("position").eq("product_id", productId);
  if (existing.error) return { error: `Could not upload: ${existing.error.message}` };
  if (existing.data.length >= MAX_PHOTOS) return { error: `A product can have ${MAX_PHOTOS} photos at most.` };
  const position = Math.max(-1, ...existing.data.map((i) => i.position)) + 1;

  const path = `${productId}/${randomUUID()}.jpg`;
  const bucket = db.storage.from("product-images");
  const upload = await bucket.upload(path, file, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upload.error) return { error: `Could not upload: ${upload.error.message}` };
  const saved = await db.from("product_images").insert({ product_id: productId, storage_path: path, position });
  if (saved.error) {
    await bucket.remove([path]);
    return { error: `Could not upload: ${saved.error.message}` };
  }
  updateTag("shop");
  return ok;
}

/** Photo ids in the order wanted; the first is the main photo. */
export async function orderPhotos(productId: string, ids: string[]): Promise<ActionState> {
  const db = await requireAdmin();
  uuid(productId);
  const list = z.array(z.uuid()).max(MAX_PHOTOS).parse(ids);
  for (const [position, id] of list.entries()) {
    const result = await db.from("product_images").update({ position }).eq("id", id).eq("product_id", productId);
    if (result.error) return { error: `Could not reorder: ${result.error.message}` };
  }
  updateTag("shop");
  return ok;
}

export async function removePhoto(productId: string, id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const removed = await db.from("product_images").delete().eq("id", uuid(id)).eq("product_id", uuid(productId)).select("storage_path");
  if (removed.error) return { error: `Could not remove it: ${removed.error.message}` };
  const path = removed.data[0]?.storage_path;
  if (path) {
    // a past order may still show this photo, so keep the file then
    const used = await db.from("order_items").select("id").eq("image_path", path).limit(1);
    if (!used.error && !used.data.length) await db.storage.from("product-images").remove([path]);
  }
  updateTag("shop");
  return ok;
}
