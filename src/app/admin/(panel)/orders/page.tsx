import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { FILTERS, searchTerm } from "@/lib/orders";
import { ORDER_ROW, OrderRow, type OrderRowData } from "./row";

const LIMIT = 100;

export default async function Orders({ searchParams }: PageProps<"/admin/orders">) {
  const db = await requireAdmin();
  const query = await searchParams;
  const typed = typeof query.q === "string" ? query.q : "";
  const term = searchTerm(typed);
  const [key, , statuses] = FILTERS.find(([k]) => k === query.show) ?? FILTERS[0];

  let request = db.from("orders").select(ORDER_ROW).order("created_at", { ascending: false }).limit(LIMIT);
  // a search looks through every order, whichever tab is open
  if (term) request = "number" in term ? request.eq("order_number", term.number) : request.ilike("phone", `%${term.phone}%`);
  else if (statuses) request = request.in("status", statuses);
  const { data, error } = typed && !term ? { data: [], error: null } : await request;
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  const orders = data as OrderRowData[];

  return (
    <div className="grid gap-3">
      <h1>Orders</h1>
      <form action="/admin/orders" className="flex gap-2" role="search">
        <input key={typed} name="q" defaultValue={typed} placeholder="Order number or phone" aria-label="Order number or phone" maxLength={30} />
        <button className="ghost">Search</button>
      </form>
      {typed ? (
        <p className="hint">Results for “{typed}” · <Link href="/admin/orders" className="underline">clear</Link></p>
      ) : (
        <div className="filters">
          {FILTERS.map(([k, label]) => (
            <Link key={k} href={`/admin/orders?show=${k}`} aria-current={k === key ? "page" : undefined}>{label}</Link>
          ))}
        </div>
      )}
      {orders.length === 0 && <p className="card">No orders here.</p>}
      <ul className="grid gap-2">
        {orders.map((o) => <OrderRow key={o.id} order={o} />)}
      </ul>
      {orders.length === LIMIT && <p className="hint">Showing the latest {LIMIT}. Search to find older ones.</p>}
    </div>
  );
}
