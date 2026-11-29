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
