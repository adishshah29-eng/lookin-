import Link from "next/link";
import { connection } from "next/server";
import { pageDb } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { customerSearch, SEGMENTS, segmentKey, SORTS, sortOf } from "@/lib/customers";
import { when } from "@/lib/orders";
import { AdminIcon } from "../icons";
import { PageHead } from "../page-head";

const LIMIT = 100;

export default async function Customers({ searchParams }: PageProps<"/admin/customers">) {
  const q = await searchParams;
  const db = await pageDb();
  await connection(); // "not ordered for 90 days" is worked out from the time the page is asked for
  const segment = segmentKey(q.segment);
  const [sortKey, , column] = sortOf(q.sort);
  const typed = typeof q.q === "string" ? q.q : "";
  const term = customerSearch(typed);

  let request = db.from("customer_summary").select("phone, name, city, orders, spent, last_order, tags").order(column, { ascending: false }).limit(LIMIT);
  if (segment === "repeat") request = request.gte("orders", 2);
  if (segment === "new") request = request.eq("orders", 1);
  if (segment === "lapsed") request = request.lt("last_order", new Date(new Date().getTime() - 90 * 86_400_000).toISOString());
  if (term) {
    if ("tag" in term) request = request.contains("tags", [term.tag]);
    else if ("phone" in term) request = request.ilike("phone", `%${term.phone}%`);
    else request = request.ilike("name", `%${term.name}%`);
  }
  const { data, error } = await request;
  if (error) throw new Error(`Could not load customers: ${error.message}`);
  const href = (over: Record<string, string>) => `/admin/customers?${new URLSearchParams({ segment, sort: sortKey, ...(typed ? { q: typed } : {}), ...over })}`;

  return (
    <>
      <PageHead title="Customers" actions={<a href="/admin/customers/export" className="ghost" download>Export CSV</a>} />
      <div className="card flush">
        <div className="card-bar">
          <div className="filters flex-1">
            {SEGMENTS.map(([k, label]) => <Link key={k} href={href({ segment: k })} aria-current={k === segment ? "page" : undefined}>{label}</Link>)}
          </div>
          <form action="/admin/customers" className="flex gap-2" role="search">
            <input type="hidden" name="segment" value={segment} />
            <input type="hidden" name="sort" value={sortKey} />
            <input key={typed} name="q" defaultValue={typed} placeholder="Name, phone or #tag" aria-label="Name, phone or tag" maxLength={40} className="!w-56" />
            <button className="ghost" aria-label="Search"><AdminIcon name="search" /></button>
          </form>
        </div>
        <div className="card-bar">
          <span className="hint px-2">Sort by</span>
          <div className="filters">
            {SORTS.map(([k, label]) => <Link key={k} href={href({ sort: k })} aria-current={k === sortKey ? "page" : undefined}>{label}</Link>)}
          </div>
        </div>
        {data.length === 0 ? (
          <p className="hint p-4">{typed || segment !== "all" ? "No customers match." : "No customers yet. They appear here once someone orders."}</p>
        ) : (
          <>
            <div className="index-head customers-grid" aria-hidden="true">
              <span>Customer</span><span>Phone</span><span className="money">Orders</span><span className="money">Spent</span><span>Last order</span>
            </div>
            <ul className="index">
              {data.map((c) => (
                <li key={c.phone}>
                  <Link href={`/admin/customers/${c.phone}`} className="index-row customers-grid">
                    <span className="who truncate">
                      <b className="font-[550]">{c.name}</b>
                      <span className="hint block text-[12px]">{[c.city, ...c.tags.map((t: string) => `#${t}`)].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="phone">{c.phone}</span>
                    <span className="money orders">{c.orders} {c.orders === 1 ? "order" : "orders"}</span>
                    <span className="money spent">{rupees(c.spent)}</span>
                    <span className="date">{when(c.last_order)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {data.length === LIMIT && <p className="hint mt-3">Showing the first {LIMIT}. Search to find others, or export the full list.</p>}
    </>
  );
}
