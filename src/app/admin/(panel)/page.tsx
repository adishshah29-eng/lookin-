import Link from "next/link";
import { connection } from "next/server";
import { pageDb } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { STATUS_LABEL, type Status } from "@/lib/orders";
import { razorpayKeys } from "@/lib/server";
import { change, RANGES, rangeFor, rangeKey, summarize, type StatRow } from "@/lib/stats";
import { ActionForm } from "../action-form";
import { BarList, SalesChart } from "./charts";
import { ORDER_ROW, OrderList, type OrderRowData } from "./orders/row";
import { PageHead } from "./page-head";
import { setCod } from "./settings/actions";

const LOW = 2;
const ROWS = 1000; // the most orders one dashboard reads: Supabase's own limit per request

function Delta({ now, before }: { now: number; before: number }) {
  const pct = change(now, before);
  if (pct === null) return <span className="hint">no earlier period to compare</span>;
  return <span className={`badge ${pct >= 0 ? "success" : "critical"}`}>{pct >= 0 ? "▲" : "▼"} {Math.abs(pct)}%</span>;
}

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const key = rangeKey((await searchParams).range);
  const db = await pageDb();
  await connection(); // the periods are worked out from the time the page is asked for
  const now = new Date();
  const { prevStart } = rangeFor(key, now);
  const [window, open, flagged, products, categories, settings] = await Promise.all([
    db.from("orders").select("total, status, payment_status, payment_method, phone, created_at, order_items(product_id, product_name, qty, unit_price)")
      .gte("created_at", new Date(prevStart).toISOString()).order("created_at", { ascending: false }).limit(ROWS),
    db.from("orders").select(ORDER_ROW).in("status", ["placed", "packed"]).order("created_at"),
    db.from("orders").select(ORDER_ROW).not("needs_attention", "is", null).order("created_at"),
    db.from("products").select("id, name, category_id, is_active, product_variants(size, stock, position)")
      .order("name").order("position", { referencedTable: "product_variants" }),
    db.from("categories").select("id, name"),
    db.from("settings").select("cod_enabled").single(),
  ]);
  const error = window.error ?? open.error ?? flagged.error ?? products.error ?? categories.error ?? settings.error;
  if (error) throw new Error(`Could not load the dashboard: ${error.message}`);

  const catName = new Map(categories.data!.map((c) => [c.id, c.name]));
  const categoryOf = new Map(products.data!.filter((p) => p.category_id).map((p) => [p.id, catName.get(p.category_id!) ?? "Other"]));
  const s = summarize(window.data as unknown as StatRow[], key, now, categoryOf);

  const cod: boolean = settings.data!.cod_enabled;
  // with cash off, online payment is the only way left to buy
  const keys = razorpayKeys();
  const online = !keys ? "not set up, so nobody can order" : keys.id.startsWith("rzp_test_") ? "still in test mode, so no real money can be paid" : "";
  const toShip = open.data as unknown as OrderRowData[];
  // flagged orders first, each order once
  const action = [...new Map([...(flagged.data as unknown as OrderRowData[]), ...toShip].map((o) => [o.id, o])).values()];
  const low = products.data!
    .filter((p) => p.is_active)
    .map((p) => ({ ...p, sizes: p.product_variants.filter((v) => v.stock <= LOW) }))
    .filter((p) => p.sizes.length);

  const kpis = [
    { label: "Sales", value: rupees(s.sales), now: s.sales, before: s.before.sales },
    { label: "Orders", value: String(s.orders), now: s.orders, before: s.before.orders },
    { label: "Average order", value: rupees(s.aov), now: s.aov, before: s.before.aov },
  ];
  const statusRows = (Object.keys(STATUS_LABEL) as Status[]).filter((k) => s.byStatus[k]).map((k) => ({ name: STATUS_LABEL[k], value: s.byStatus[k], note: String(s.byStatus[k]) }));

  return (
    <>
      <PageHead title="Home" actions={
        <div className="filters">
          {RANGES.map(([k, label]) => <Link key={k} href={`/admin?range=${k}`} aria-current={k === key ? "page" : undefined} scroll={false}>{label}</Link>)}
        </div>
      } />
      <div className="grid gap-4">
        <div className="kpis">
          {kpis.map((k, i) => (
            <dl key={k.label} className="card rise" style={{ "--i": i } as React.CSSProperties}>
              <dt>{k.label}</dt><dd>{k.value}</dd><Delta now={k.now} before={k.before} />
            </dl>
          ))}
          <dl className="card rise" style={{ "--i": 3 } as React.CSSProperties}>
            <dt>Returning customers</dt><dd>{s.orders ? Math.round((s.returning / s.orders) * 100) : 0}%</dd>
            <span className="hint">of this period’s orders</span>
          </dl>
        </div>
        {window.data!.length === ROWS && <p className="hint">Showing the latest {ROWS} orders only, so older figures may be low. Use a shorter period.</p>}

        <section className="card rise" style={{ "--i": 4 } as React.CSSProperties}>
          <h2 className="mb-3">Sales per day</h2>
          {s.orders ? <SalesChart series={s.series} /> : <p className="hint">No orders in this period yet.</p>}
        </section>

        <div className="duo">
          <section className="card rise" style={{ "--i": 5 } as React.CSSProperties}>
            <h2 className="mb-3">Top kurtis</h2>
            <BarList empty="Nothing sold in this period." rows={s.top.map((t) => ({ name: t.name, value: t.sales, note: `${t.qty} sold · ${rupees(t.sales)}` }))} />
          </section>
          <section className="card rise" style={{ "--i": 6 } as React.CSSProperties}>
            <h2 className="mb-3">Sales by category</h2>
            <BarList empty="Nothing sold in this period." rows={s.categories.map((c) => ({ name: c.name, value: c.sales, note: rupees(c.sales) }))} />
          </section>
          <section className="card rise" style={{ "--i": 7 } as React.CSSProperties}>
            <h2 className="mb-3">Orders by status</h2>
            <BarList empty="No orders in this period." rows={statusRows} />
          </section>
          <section className="card rise" style={{ "--i": 8 } as React.CSSProperties}>
            <h2 className="mb-3">Payment</h2>
            <BarList empty="No orders in this period." rows={[
              { name: "Paid online", value: s.orders - s.cash, note: String(s.orders - s.cash) },
              { name: "Cash on delivery", value: s.cash, note: String(s.cash) },
            ].filter((r) => r.value)} />
            {s.unpaid.count > 0 && <p className="hint mt-3">{s.unpaid.count} unfinished {s.unpaid.count === 1 ? "payment" : "payments"} worth {rupees(s.unpaid.value)}: checkouts started but not paid.</p>}
          </section>
        </div>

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
