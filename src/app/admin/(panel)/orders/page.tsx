import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { FILTERS, searchTerm } from "@/lib/orders";
import { AdminIcon } from "../icons";
import { bulkDelivered, bulkPacked } from "./actions";
import { PageHead } from "../page-head";
import { ORDER_ROW, OrderList, type OrderRowData } from "./row";

const LIMIT = 100;

export default async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const db = await pageDb();
  const query = await searchParams;
  const typed = typeof query.q === "string" ? query.q : "";
  const term = searchTerm(typed);
  const [key, , statuses] = FILTERS.find(([k]) => k === query.show) ?? FILTERS[0];

  let request = db.from("orders").select(ORDER_ROW).order("created_at", { ascending: false }).limit(LIMIT);
  // a search looks through every order, whichever tab is open
  // words that are neither an order number nor a phone are looked up as a tag
  if (typed && !term) request = request.contains("tags", [typed.trim().slice(0, 24)]);
  else if (term) request = "number" in term ? request.eq("order_number", term.number) : request.ilike("phone", `%${term.phone}%`);
  else if (statuses) request = request.in("status", statuses);
  const { data, error } = await request;
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  const orders = data as unknown as OrderRowData[];

  return (
    <>
      <PageHead title="Orders" actions={<><a href={`/admin/orders/export?show=${key}`} className="ghost" download>Export CSV</a><Link href="/admin/orders/new" className="button">New order</Link></>} />
      <div className="card flush">
        <div className="card-bar">
          {typed ? (
            <p className="hint flex flex-1 items-center gap-2 px-2">Results for “{typed}” <Link href="/admin/orders" className="plain">Clear</Link></p>
          ) : (
            <div className="filters flex-1">
              {FILTERS.map(([k, label]) => (
                <Link key={k} href={`/admin/orders?show=${k}`} aria-current={k === key ? "page" : undefined}>{label}</Link>
              ))}
            </div>
          )}
          <form action="/admin/orders" className="flex gap-2" role="search">
            <input key={typed} name="q" defaultValue={typed} placeholder="Order number, phone or tag" aria-label="Order number, phone or tag" maxLength={30} className="!w-56" />
            <button className="ghost" aria-label="Search"><AdminIcon name="search" /></button>
          </form>
        </div>
        <form>
          <OrderList orders={orders} empty="No orders here." selectable />
          <div className="bulk card-bar">
            <span className="hint">With the selected orders:</span>
            <button formAction={bulkPacked} className="ghost">Mark packed</button>
            <button formAction={bulkDelivered} className="ghost">Mark delivered</button>
            <button formAction="/admin/print" formMethod="get" formTarget="_blank" name="type" value="slip" className="ghost">Print packing slips</button>
            <button formAction="/admin/print" formMethod="get" formTarget="_blank" name="type" value="invoice" className="ghost">Print invoices</button>
          </div>
        </form>
      </div>
      {orders.length === LIMIT && <p className="hint mt-3">Showing the latest {LIMIT}. Search to find older ones.</p>}
    </>
  );
}
