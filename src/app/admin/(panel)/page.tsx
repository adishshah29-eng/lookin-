import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { monthStart } from "@/lib/orders";
import { ORDER_ROW, OrderList, type OrderRowData } from "./orders/row";
import { PageHead } from "./page-head";

const LOW = 2;

export default async function Dashboard() {
  const db = await requireAdmin();
  await connection(); // "this month" is worked out when the page is asked for
  const since = monthStart(new Date()).toISOString();
  const [month, open, flagged, products] = await Promise.all([
    // unpaid attempts are left out: they are not orders, and a flood of them would push real ones past the row limit
    db.from("orders").select("total, status, payment_status").gte("created_at", since).neq("status", "pending_payment"),
    db.from("orders").select(ORDER_ROW).in("status", ["placed", "packed"]).order("created_at"),
    db.from("orders").select(ORDER_ROW).not("needs_attention", "is", null).order("created_at"),
    db.from("products").select("id, name, product_variants(size, stock, position)").eq("is_active", true)
      .order("name").order("position", { referencedTable: "product_variants" }),
  ]);
  const error = month.error ?? open.error ?? flagged.error ?? products.error;
  if (error) throw new Error(`Could not load the dashboard: ${error.message}`);

  const orders = month.data!.filter((o) => o.status !== "cancelled").length;
  // money in hand: paid online or cash collected
  const revenue = month.data!.filter((o) => o.payment_status === "paid" || o.payment_status === "cod_collected").reduce((sum, o) => sum + o.total, 0);
  const toShip = open.data as unknown as OrderRowData[];
  // flagged orders first, each order once
  const action = [...new Map([...(flagged.data as unknown as OrderRowData[]), ...toShip].map((o) => [o.id, o])).values()];
  const low = products.data!
    .map((p) => ({ ...p, sizes: p.product_variants.filter((v) => v.stock <= LOW) }))
    .filter((p) => p.sizes.length);

  return (
    <>
      <PageHead title="Home" />
      <div className="grid gap-4">
        <dl className="card metrics">
          {[["Orders this month", orders], ["Paid, from this month’s orders", rupees(revenue)], ["Still to ship", toShip.length]].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <section className="card flush">
          <h2 className="px-4 pt-4 pb-3">Needs action</h2>
          <OrderList orders={action} empty="Nothing waiting. New orders show here." />
        </section>

        <section className="card flush">
          <h2 className="px-4 pt-4 pb-3">Low stock</h2>
          {low.length === 0 ? (
            <p className="hint px-4 pb-4">Every size of every shown product has more than {LOW} left.</p>
          ) : (
            <ul className="index">
              {low.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${p.id}`} className="index-row grid-cols-[minmax(0,1fr)_auto]">
                    <span className="num truncate">{p.name}</span>
                    <span className="hint">{p.sizes.map((v) => `${v.size}: ${v.stock || "sold out"}`).join(" · ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
