"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "../actions";

// the first four are the phone's tab bar; "wide" ones show in the sidebar only (Settings links to them)
const TABS = [
  ["/admin", "Dashboard"],
  ["/admin/orders", "Orders"],
  ["/admin/products", "Products"],
  ["/admin/settings", "Settings"],
  ["/admin/categories", "Categories", "wide"],
];

export function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Admin">
      {TABS.map(([href, text, wide]) => {
        const here = href === "/admin" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} className={wide} aria-current={here ? "page" : undefined}>{text}</Link>;
      })}
      {/* a full page load, so the shop's and the admin's styles never mix */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="wide">View shop</a>
      <form action={signOut} className="wide">
        <button>Sign out</button>
      </form>
    </nav>
  );
}
