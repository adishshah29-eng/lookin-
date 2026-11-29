"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { parseSettings } from "@/lib/settings";
import type { ActionState } from "../../action-form";

export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const { data, error } = parseSettings(form);
  if (!data) return { error: error! };
  const shop = await db.from("settings").update(data.public).eq("id", 1).select("id");
  if (shop.error || !shop.data.length) return { error: `Could not save: ${shop.error?.message ?? "no settings row"}` };
  const alerts = await db.from("private_settings").update(data.private).eq("id", 1);
  if (alerts.error) return { error: `Saved, except the order alert settings: ${alerts.error.message}` };
  updateTag("shop");
  redirect(`/admin/settings?saved=${Date.now()}`);
}
