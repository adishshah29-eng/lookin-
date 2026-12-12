"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUserId, requireAdmin } from "@/lib/admin";
import { serviceDb } from "@/lib/server";
import type { ActionState } from "../../action-form";

const person = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("That email doesn’t look right.")).pipe(z.string().max(120)),
  password: z.string().min(10, "The password needs at least 10 characters.").max(72, "The password is too long (72 characters at most)."),
});

/** Makes a sign-in for a helper and gives it admin rights. They can change anything in the admin, so only add people you trust. */
export async function addStaff(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = person.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const service = serviceDb();
  const made = await service.auth.admin.createUser({ email: parsed.data.email, password: parsed.data.password, email_confirm: true });
  if (made.error || !made.data.user) {
    return { error: /already|registered|exists/i.test(made.error?.message ?? "") ? "Someone already has an account with that email." : `Could not add them: ${made.error?.message}` };
  }
  const granted = await service.from("admin_users").insert({ user_id: made.data.user.id });
  if (granted.error) {
    await service.auth.admin.deleteUser(made.data.user.id); // no half-made accounts
    return { error: `Could not make them an admin: ${granted.error.message}` };
  }
  revalidatePath("/admin/staff");
  return { error: "" };
}

/** Takes away a helper's access and deletes their sign-in. The database refuses to remove the last admin. */
export async function removeStaff(userId: string): Promise<ActionState> {
  await requireAdmin();
  const id = z.uuid().parse(userId);
  const me = await currentUserId();
  if (id === me) return { error: "You can’t remove yourself. Ask another admin to do it." };
  const service = serviceDb();
  const removed = await service.from("admin_users").delete().eq("user_id", id);
  if (removed.error) return { error: /at least one admin/.test(removed.error.message) ? "The shop must keep at least one admin." : `Could not remove them: ${removed.error.message}` };
  await service.auth.admin.deleteUser(id); // the account is useless now; a failure here leaves no access behind
  revalidatePath("/admin/staff");
  return { error: "" };
}
