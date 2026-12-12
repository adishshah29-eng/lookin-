"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { isPhone } from "@/lib/customers";
import { parseTags } from "@/lib/orders";
import type { ActionState } from "../../action-form";

/** The owner's own notes and tags for a customer. The rest of what the page shows comes from their orders. */
export async function saveCustomer(phone: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  if (!isPhone(phone)) return { error: "That is not a customer." };
  const notes = z.string().max(1000).safeParse(form.get("notes") ?? "");
  if (!notes.success) return { error: "The note is too long (1000 letters at most)." };
  const row = { notes: notes.data, tags: parseTags(String(form.get("tags") ?? "")), updated_at: new Date().toISOString() };
  const updated = await db.from("customers").update(row).eq("phone", phone).select("phone");
  if (updated.error) return { error: `Could not save: ${updated.error.message}` };
  if (!updated.data.length) {
    const made = await db.from("customers").insert({ phone, ...row });
    if (made.error) return { error: `Could not save: ${made.error.message}` };
  }
  refresh();
  return { error: "" };
}
