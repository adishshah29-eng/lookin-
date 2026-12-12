"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminIcon } from "./icons";

// on a phone only the four with an icon show, along the bottom; the sidebar also shows the rest
const TABS = [
  ["/admin", "Home", "home"],
  ["/admin/orders", "Orders", "orders"],
  ["/admin/products", "Products", "products"],
  ["/admin/categories", "Categories", null],
  ["/admin/inventory", "Inventory", null],
  ["/admin/customers", "Customers", "customers"],
  ["/admin/reports", "Reports", null],
  ["/admin/blog", "Blog", null],
  ["gap"],
  ["/", "View shop", "view"],
  ["/admin/settings", "Settings", "settings"],
] as const;

export function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Admin">
      {TABS.map((tab) => {
        if (tab.length === 1) return <span key="gap" className="gap" />;
        const [href, text, icon] = tab;
        const here = href === "/admin" ? path === href : path.startsWith(href) && href !== "/";
        const className = !icon ? "sub" : href === "/" ? "wide" : undefined;
        // a full page load for the shop, so the shop's and the admin's styles never mix
        if (href === "/") return <a key={href} href={href} className={className}><AdminIcon name="view" />{text}</a>;
        return (
          <Link key={href} href={href} className={className} aria-current={here ? "page" : undefined}>
            {icon && <AdminIcon name={icon} />}{text}
          </Link>
        );
      })}
    </nav>
  );
}
