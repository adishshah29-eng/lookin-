"use server";

import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { isLayout } from "@/lib/layouts";
import type { ActionState } from "../../action-form";

/** Makes a design the shop's homepage. */
export async function setLayout(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  if (!isLayout(id)) return { error: "There is no such design." };
  const saved = await db.from("settings").update({ home_layout: id }).eq("id", 1).select("id");
  if (saved.error || !saved.data.length) return { error: `Could not change it: ${saved.error?.message ?? "no settings row"}` };
  updateTag("shop");
  return { error: "" };
}
