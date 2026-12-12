import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, userClient } from "./session";

/**
 * Call first in every admin page and server action. Returns a database client for the signed-in admin.
 * The database verifies the token; Row Level Security enforces the same rule again on every query.
 */
export async function requireAdmin() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (token) {
    const db = userClient(token);
    const { data, error, status } = await db.rpc("is_admin");
    if (data === true) return db;
    // an outage is not a sign-out
    if (error && status !== 401 && status !== 403) throw new Error(`Could not check your sign-in: ${error.message}`);
  }
  redirect("/admin/login");
}

/**
 * For admin pages only: skips the sign-in check so the page's own queries start at once.
 * The panel layout runs requireAdmin() beside the page, and Row Level Security refuses a non-admin's queries anyway.
 * Server actions must still call requireAdmin().
 */
export async function pageDb() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) redirect("/admin/login");
  return userClient(token);
}

/** The signed-in admin's own id, read from the sign-in token that requireAdmin has already had the database check. */
export async function currentUserId() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  try {
    const sub = JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString()).sub;
    return typeof sub === "string" ? sub : undefined;
  } catch {
    return undefined;
  }
}
