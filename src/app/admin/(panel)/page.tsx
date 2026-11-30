import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { monthStart } from "@/lib/orders";
import { razorpayKeys } from "@/lib/server";
import { ActionForm } from "../action-form";
import { ORDER_ROW, OrderList, type OrderRowData } from "./orders/row";
import { PageHead } from "./page-head";
import { setCod } from "./settings/actions";

const LOW = 2;

export default async function Dashboard() {
  const db = await requireAdmin();
  await connection(); // "this month" is worked out when the page is asked for
  const since = monthStart(new Date()).toISOString();
  const [month, open, flagged, products, settings] = await Promise.all([
    // unpaid attempts are left out: they are not orders, and a flood of them would push real ones past the row limit
    db.from("orders").select("total, status, payment_status").gte("created_at", since).neq("status", "pending_payment"),
    db.from("orders").select(ORDER_ROW).in("status", ["placed", "packed"]).order("created_at"),
    db.from("orders").select(ORDER_ROW).not("needs_attention", "is", null).order("created_at"),
    db.from("products").select("id, name, product_variants(size, stock, position)").eq("is_active", true)
      .order("name").order("position", { referencedTable: "product_variants" }),
    db.from("settings").select("cod_enabled").single(),
  ]);
  const error = month.error ?? open.error ?? flagged.error ?? products.error ?? settings.error;
  if (error) throw new Error(`Could not load the dashboard: ${error.message}`);

  const cod: boolean = settings.data!.cod_enabled;
  // with cash off, online payment is the only way left to buy
  const keys = razorpayKeys();
  const online = !keys ? "not set up, so nobody can order" : keys.id.startsWith("rzp_test_") ? "still in test mode, so no real money can be paid" : "";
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

        <section className="card flex items-center justify-between gap-4">
          <div>
            <h2>Cash on delivery {cod ? <span className="badge success">On</span> : <span className="badge critical">Off</span>}</h2>
            <p className="hint">{cod
              ? "Offered on every kurti that allows it. Switch off to stop all new cash orders at once."
              : "Off for the whole shop: no new cash orders. Orders already placed are not changed."}</p>
            {!cod && online && <p role="status" className="error">Online payment is {online}.</p>}
          </div>
          <ActionForm action={setCod.bind(null, !cod)}>
            <button role="switch" aria-checked={cod} aria-label="Cash on delivery for the whole shop"
              className="grid min-h-[var(--h)] min-w-11 cursor-pointer place-items-center">
              <span className="switch" aria-hidden="true" />
            </button>
          </ActionForm>
        </section>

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
