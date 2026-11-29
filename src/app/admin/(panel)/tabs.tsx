"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "../actions";

// Dashboard, Orders and Settings join this list when they are built (M5).
const TABS = [
  ["/admin/products", "Products"],
  ["/admin/categories", "Categories"],
];

export function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Admin">
      {TABS.map(([href, text]) => (
        <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined}>{text}</Link>
      ))}
      {/* a full page load, so the shop's and the admin's styles never mix */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">View shop</a>
      <form action={signOut}>
        <button>Sign out</button>
      </form>
    </nav>
  );
}
