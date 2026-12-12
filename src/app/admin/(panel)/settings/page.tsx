import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { signOut } from "../../actions";
import { PageHead } from "../page-head";
import { SettingsForm, type SettingsValues } from "./form";

export default async function Settings({ searchParams }: PageProps<"/admin/settings">) {
  const db = await pageDb();
  const { saved } = await searchParams;
  const [shop, alerts] = await Promise.all([
    db.from("settings").select("*").single(),
    db.from("private_settings").select("order_alerts_enabled, alert_email").single(),
  ]);
  const error = shop.error ?? alerts.error;
  if (error) throw new Error(`Could not load the settings: ${error.message}`);
  const values = { ...shop.data, ...alerts.data } as SettingsValues;

  return (
    <>
      <PageHead title="Settings" sub={saved && <span role="status" className="ok">Saved.</span>}
        actions={<Link href="/admin/staff" className="ghost max-[799px]:hidden">Staff</Link>} />
      {/* the phone's tab bar has room for four, so the rest is here too */}
      <div className="mb-4 flex flex-wrap gap-2 min-[800px]:hidden">
        <Link href="/admin/categories" className="ghost">Categories</Link>
        <Link href="/admin/inventory" className="ghost">Inventory</Link>
        <Link href="/admin/reports" className="ghost">Reports</Link>
        <Link href="/admin/blog" className="ghost">Blog</Link>
        <Link href="/admin/staff" className="ghost">Staff</Link>
        {/* a full page load, so the shop's and the admin's styles never mix */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="ghost">View shop</a>
        <form action={signOut}><button className="ghost">Sign out</button></form>
      </div>
      {/* a new key after each save, so the form shows what was stored */}
      <SettingsForm key={String(saved ?? "")} values={values} />
    </>
  );
}
