"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { canCancel, canSetPayment, courierInput, nextSteps, type PaymentStatus, type Status } from "@/lib/orders";
import type { ActionState } from "../../action-form";

type Db = Awaited<ReturnType<typeof requireAdmin>>;
const ok = { error: "" };
const uuid = (value: unknown) => z.uuid().parse(value);
const CHANGED = { error: "This order was just changed. Reload the page and try again." };
const failed = (message: string) => ({ error: `Could not save: ${message}` });

const readOrder = (db: Db, id: string) => db.from("orders").select("status, payment_status").eq("id", uuid(id)).single();

/** Puts back the stock an order took. Each item is claimed first, so it can only be returned once. */
async function restock(db: Db, orderId: string) {
  const items = await db.from("order_items").select("id, variant_id, qty").eq("order_id", orderId).eq("stock_deducted", true);
  if (items.error) return false;
  let all = true;
  for (const item of items.data) {
    const claimed = await db.from("order_items").update({ stock_deducted: false }).eq("id", item.id).eq("stock_deducted", true).select("id");
    if (claimed.error) { all = false; continue; }
    // nothing claimed: already returned. No variant: the size was removed since.
    if (!claimed.data.length || !item.variant_id) continue;
    let returned = false;
    // written only if the stock hasn't moved in between, so a sale made meanwhile isn't undone
    for (let attempt = 0; attempt < 3 && !returned; attempt++) {
      const now = await db.from("product_variants").select("stock").eq("id", item.variant_id).maybeSingle();
      if (now.error) break;
      if (!now.data) { returned = true; break; }
      const write = await db.from("product_variants").update({ stock: now.data.stock + item.qty })
        .eq("id", item.variant_id).eq("stock", now.data.stock).select("id");
      returned = !write.error && write.data.length > 0;
    }
    if (!returned) {
      await db.from("order_items").update({ stock_deducted: true }).eq("id", item.id);
      all = false;
    }
  }
  return all;
}

export async function changeStatus(id: string, to: Status, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  const from = order.data.status as Status;
  if (to === "cancelled" ? !canCancel(from) : !nextSteps(from).includes(to)) return CHANGED;
  const payment: PaymentStatus = order.data.payment_status;
  // cancelling decides about money and stock, so it must be about the order as the owner saw it
  if (to === "cancelled" && form.get("seen") !== `${from} ${payment}`) {
    refresh();
    return { error: "This order was just changed. Check it again before cancelling." };
  }

  let courier = {};
  if (to === "shipped") {
    const parsed = courierInput.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    courier = parsed.data;
  }
  let update = db.from("orders").update({ status: to, ...courier }).eq("id", id).eq("status", from);
  if (to === "cancelled") update = update.eq("payment_status", payment);
  const result = await update.select("id");
  if (result.error) return failed(result.error.message);
  if (!result.data.length) return CHANGED;

  if (to === "cancelled" && form.has("restock")) {
    const returned = await restock(db, id);
    updateTag("shop");
    if (!returned) return { error: "The order is cancelled, but not all stock went back. Check the stock on those products." };
  }
  refresh();
  return ok;
}

/** For a cancelled order whose stock is still out: not ticked at the time, or the return didn't finish. */
export async function returnStock(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  if (order.data.status !== "cancelled") return CHANGED;
  const returned = await restock(db, id);
  updateTag("shop");
  if (!returned) return { error: "Not all stock went back. Try again, or check the stock on those products." };
  refresh();
  return ok;
}

export async function saveCourier(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const parsed = courierInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const result = await db.from("orders").update(parsed.data).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  refresh();
  return ok;
}

export async function setPayment(id: string, to: "cod_collected" | "refunded"): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  const from = order.data.payment_status as PaymentStatus;
  if (!canSetPayment(to, order.data.status as Status, from)) return CHANGED;
  const result = await db.from("orders").update({ payment_status: to }).eq("id", id).eq("payment_status", from).select("id");
  if (result.error) return failed(result.error.message);
  if (!result.data.length) return CHANGED;
  refresh();
  return ok;
}

export async function saveNotes(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const notes = z.string().max(1000).safeParse(form.get("admin_notes"));
  if (!notes.success) return { error: "The note is too long (1000 letters at most)." };
  const result = await db.from("orders").update({ admin_notes: notes.data }).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  refresh();
  return ok;
}

export async function clearAttention(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("orders").update({ needs_attention: null }).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  refresh();
  return ok;
}
