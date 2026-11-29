import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { monthStart } from "@/lib/orders";
import { ORDER_ROW, OrderRow, type OrderRowData } from "./orders/row";

const LOW = 2;

export default async function Dashboard() {
  const db = await requireAdmin();
  await connection(); // "this month" is worked out when the page is asked for
  const since = monthStart(new Date()).toISOString();
  const [month, open, flagged, products] = await Promise.all([
    db.from("orders").select("total, status, payment_status").gte("created_at", since),
    db.from("orders").select(ORDER_ROW).in("status", ["placed", "packed"]).order("created_at"),
    db.from("orders").select(ORDER_ROW).not("needs_attention", "is", null).order("created_at"),
    db.from("products").select("id, name, product_variants(size, stock, position)").eq("is_active", true)
      .order("name").order("position", { referencedTable: "product_variants" }),
  ]);
  const error = month.error ?? open.error ?? flagged.error ?? products.error;
  if (error) throw new Error(`Could not load the dashboard: ${error.message}`);

  const orders = month.data!.filter((o) => o.status !== "pending_payment" && o.status !== "cancelled").length;
  // money in hand: paid online or cash collected
  const revenue = month.data!.filter((o) => o.payment_status === "paid" || o.payment_status === "cod_collected").reduce((sum, o) => sum + o.total, 0);
  const toShip = open.data as OrderRowData[];
  // flagged orders first, each order once
  const action = [...new Map([...(flagged.data as OrderRowData[]), ...toShip].map((o) => [o.id, o])).values()];
  const low = products.data!
    .map((p) => ({ ...p, sizes: p.product_variants.filter((v) => v.stock <= LOW) }))
    .filter((p) => p.sizes.length);

  return (
    <div className="grid gap-4">
      <h1>Dashboard</h1>
      <dl className="grid grid-cols-3 gap-2">
        {[["Orders this month", orders], ["Money received this month", rupees(revenue)], ["Still to ship", toShip.length]].map(([label, value]) => (
          <div key={label} className="card flex flex-col-reverse justify-end gap-1 !p-3">
            <dt className="hint">{label}</dt>
            <dd className="text-[22px] font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <h2>Needs action</h2>
      {action.length === 0 && <p className="card">Nothing waiting. New orders show here.</p>}
      <ul className="grid gap-2">
        {action.map((o) => <OrderRow key={o.id} order={o} />)}
      </ul>

      <h2>Low stock</h2>
      {low.length === 0 && <p className="card">Every size of every shown product has more than {LOW} left.</p>}
      <ul className="grid gap-2">
        {low.map((p) => (
          <li key={p.id} className="card !p-0">
            <Link href={`/admin/products/${p.id}`} className="block p-3">
              <b className="block">{p.name}</b>
              <span className="hint">{p.sizes.map((v) => `${v.size}: ${v.stock || "sold out"}`).join(" · ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
