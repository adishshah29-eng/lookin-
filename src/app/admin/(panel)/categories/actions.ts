"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { slugify } from "@/lib/product";
import type { ActionState } from "../../action-form";

const HOME_LIMIT = 3;
const ok = { error: "" };
const name = z.string().trim().min(1).max(40);
const done = () => {
  updateTag("shop");
  return ok;
};

export async function addCategory(_: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const parsed = name.safeParse(form.get("name"));
  const slug = parsed.success ? slugify(parsed.data) : "";
  if (!parsed.success || !slug) return { error: "Enter a name in English letters or numbers, up to 40 long." };

  const last = await db.from("categories").select("position").order("position", { ascending: false }).limit(1);
  if (last.error) return { error: `Could not add it: ${last.error.message}` };
  const result = await db.from("categories").insert({ name: parsed.data, slug, position: (last.data[0]?.position ?? 0) + 1 });
  if (result.error) return { error: result.error.code === "23505" ? "That category already exists." : `Could not add it: ${result.error.message}` };
  return done();
}

/** Renames and sets the home page tick. The web address stays, so shared links keep working. */
export async function saveCategory(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  z.uuid().parse(id);
  const parsed = name.safeParse(form.get("name"));
  if (!parsed.success) return { error: "Enter a name, up to 40 letters." };
  const show_on_home = form.has("show_on_home");

  if (show_on_home) {
    const others = await db.from("categories").select("id").eq("show_on_home", true).neq("id", id);
    if (others.error) return { error: `Could not save: ${others.error.message}` };
    if (others.data.length >= HOME_LIMIT) return { error: `Only ${HOME_LIMIT} categories show on the home page. Untick another one first.` };
  }
  const result = await db.from("categories").update({ name: parsed.data, show_on_home }).eq("id", id);
  if (result.error) return { error: `Could not save: ${result.error.message}` };
  return done();
}

export async function moveCategory(id: string, by: -1 | 1): Promise<ActionState> {
  const db = await requireAdmin();
  const all = await db.from("categories").select("id").order("position").order("name");
  if (all.error) return { error: `Could not move it: ${all.error.message}` };
  const ids: string[] = all.data.map((c) => c.id);
  const from = ids.indexOf(id);
  const to = from + (by === -1 ? -1 : 1);
  if (from < 0 || to < 0 || to >= ids.length) return ok;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  for (const [i, categoryId] of ids.entries()) {
    const result = await db.from("categories").update({ position: i + 1 }).eq("id", categoryId);
    if (result.error) return { error: `Could not move it: ${result.error.message}` };
  }
  return done();
}

/** Products in it are kept and left without a category. */
export async function deleteCategory(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("categories").delete().eq("id", z.uuid().parse(id));
  if (result.error) return { error: `Could not delete it: ${result.error.message}` };
  return done();
}
