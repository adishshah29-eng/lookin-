"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import type { ActionState } from "../../action-form";

const REASONS = ["Received stock", "Damaged or lost", "Recount", "Sold elsewhere", "Other"];

async function adjust(variant: string, mode: "add" | "set", amount: number, reason: string): Promise<ActionState> {
  const db = await requireAdmin();
  const done = await db.rpc("adjust_stock", { p_variant: z.uuid().parse(variant), p_mode: mode, p_amount: amount, p_reason: reason });
  if (done.error) {
    return { error: done.error.message.includes("below zero") ? "Stock can’t go below zero." : `Could not save: ${done.error.message}` };
  }
  updateTag("shop"); // the shop shows what is left
  refresh();
  return { error: "" };
}

/** The − and + buttons. */
export async function nudge(variant: string, by: 1 | -1): Promise<ActionState> {
  return adjust(variant, "add", by, "Quick change");
}

/** The Set box: make the stock exactly this, with a reason for the history. */
export async function setStock(variant: string, _: ActionState, form: FormData): Promise<ActionState> {
  const stock = z.coerce.number().int().min(0, "Stock can’t go below zero.").max(100000, "That is too many.").safeParse(String(form.get("stock") ?? "").trim() || "x");
  if (!stock.success) return { error: stock.error.issues[0].code === "invalid_type" ? "Enter a whole number." : stock.error.issues[0].message };
  const reason = String(form.get("reason") ?? "");
  return adjust(variant, "set", stock.data, REASONS.includes(reason) ? reason : "Recount");
}
