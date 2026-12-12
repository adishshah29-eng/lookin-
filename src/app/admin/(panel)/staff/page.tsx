import { currentUserId, requireAdmin } from "@/lib/admin";
import { serviceDb } from "@/lib/server";
import { ActionForm } from "../../action-form";
import { PageHead } from "../page-head";
import { addStaff, removeStaff } from "./actions";

export default async function Staff() {
  await requireAdmin(); // this page reads with full rights, so the sign-in is checked here, not only by the layout
  const service = serviceDb();
  const [admins, me] = await Promise.all([
    service.from("admin_users").select("user_id, created_at").order("created_at"),
    currentUserId(),
  ]);
  if (admins.error) throw new Error(`Could not load the staff: ${admins.error.message}`);
  const people = await Promise.all(admins.data.map(async (a) => ({
    ...a,
    email: await service.auth.admin.getUserById(a.user_id).then((r) => r.data.user?.email ?? "Unknown").catch(() => "Unknown"),
  })));

  return (
    <>
      <PageHead title="Staff" back={["/admin/settings", "Settings"]} sub="Everyone here can do everything in the admin: orders, products, settings and staff. Only add people you trust." />
      <div className="card flush">
        <ul className="index">
          {people.map((p) => (
            <li key={p.user_id} className="index-row grid-cols-[minmax(0,1fr)_auto]">
              <span className="truncate"><b className="font-[550]">{p.email}</b>{p.user_id === me && <span className="badge ml-2">You</span>}</span>
              {p.user_id !== me && (
                <ActionForm action={removeStaff.bind(null, p.user_id)} confirm={`Remove ${p.email}? They will no longer be able to sign in.`}>
                  <button className="ghost">Remove</button>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className="card mt-4">
        <h2>Add a helper</h2>
        <p className="hint mb-3">This makes a sign-in for them. Tell them the email and password yourself, and ask them to keep it private.</p>
        <ActionForm action={addStaff} className="grid max-w-md gap-3">
          <label className="field">Email<input name="email" type="email" autoComplete="off" required maxLength={120} /></label>
          <label className="field">Password (10 or more characters)<input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={72} /></label>
          <button className="button justify-self-start">Add helper</button>
        </ActionForm>
      </div>
    </>
  );
}
