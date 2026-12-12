import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { signOut } from "../actions";
import { AdminIcon } from "./icons";
import { Tabs } from "./tabs";

// the sign-in check runs here, beside the page, instead of before it
async function Guard() {
  await requireAdmin();
  return null;
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        <Link href="/admin" className="mark">LOOK IN<small>Admin</small></Link>
        <form action="/admin/orders" role="search" className="top-search">
          <AdminIcon name="search" />
          <input name="q" placeholder="Search orders by number or phone" aria-label="Search orders by number or phone" maxLength={30} />
        </form>
        <details className="account">
          <summary aria-label="Account"><span className="avatar" aria-hidden="true">LI</span><span className="name">Look In</span></summary>
          <div className="account-menu">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/"><AdminIcon name="view" />View shop</a>
            <form action={signOut}><button><AdminIcon name="exit" />Sign out</button></form>
          </div>
        </details>
      </header>
      <div className="shell">
        <Suspense fallback={null}>
          <Guard />
          <Tabs />
        </Suspense>
        <main className="panel">{children}</main>
      </div>
    </>
  );
}
