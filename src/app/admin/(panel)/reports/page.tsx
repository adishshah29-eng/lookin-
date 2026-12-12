import Link from "next/link";
import { connection } from "next/server";
import { pageDb } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { REPORT_COLUMNS, report, reportRange, type ReportRow } from "@/lib/reports";
import { BarList, SalesChart } from "../charts";
import { PageHead } from "../page-head";

const ROWS = 5000; // the most orders one report reads
const PAGE = 1000; // Supabase's own limit per request

export default async function Reports({ searchParams }: PageProps<"/admin/reports">) {
  const q = await searchParams;
  const db = await pageDb();
  await connection(); // "the last 30 days" depends on when the page is asked for
  const range = reportRange(q.from, q.to, new Date());
  const rows: ReportRow[] = [];
  for (let from = 0; from < ROWS; from += PAGE) {
    const { data, error } = await db.from("orders").select(REPORT_COLUMNS)
      .gte("created_at", range.gte).lt("created_at", range.lt).order("created_at").order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`Could not load the report: ${error.message}`);
    rows.push(...(data as unknown as ReportRow[]));
    if (data.length < PAGE) break;
  }
  const r = report(rows, range.from, range.to);
  const link = (kind: string) => `/admin/reports/export?kind=${kind}&from=${range.from}&to=${range.to}`;
  const metrics = [
    ["Sales", rupees(r.sales)], ["Orders", String(r.orders)], ["Average order", rupees(r.aov)], ["Pieces sold", String(r.pieces)],
    ["Shipping collected", rupees(r.shipping)], ["Customers", `${r.customers} (${r.repeat} repeat)`],
  ];

  return (
    <>
      <PageHead title="Reports" sub={`${range.from} to ${range.to}. Counts orders that are placed: not unpaid, cancelled or refunded.`} />
      <div className="card">
        <form action="/admin/reports" className="flex flex-wrap items-end gap-3" role="search">
          <label className="field">From<input type="date" name="from" defaultValue={range.from} /></label>
          <label className="field">To<input type="date" name="to" defaultValue={range.to} /></label>
          <button className="button">Show report</button>
          <Link href="/admin/reports" className="ghost">Last 30 days</Link>
        </form>
      </div>

      <div className="kpis mt-4">
        {metrics.map(([label, value]) => <dl key={label} className="card"><dt>{label}</dt><dd>{value}</dd></dl>)}
      </div>

      <div className="card mt-4">
        <h2>Sales by day</h2>
        {r.orders ? <SalesChart series={r.days} /> : <p className="hint">No orders in these days.</p>}
      </div>

      <div className="duo mt-4">
        <div className="card">
          <h2>Products</h2>
          <BarList empty="Nothing sold." rows={r.products.slice(0, 15).map((p) => ({ name: p.name, value: p.sales, note: `${p.qty} sold · ${rupees(p.sales)}` }))} />
        </div>
        <div className="card">
          <h2>States</h2>
          <BarList empty="No orders." rows={r.states.slice(0, 15).map((s) => ({ name: s.name, value: s.sales, note: `${s.qty} orders · ${rupees(s.sales)}` }))} />
        </div>
      </div>
      <div className="duo mt-4">
        <div className="card">
          <h2>Payment</h2>
          <BarList empty="No orders." rows={[
            { name: "Online", value: r.online.sales, note: `${r.online.orders} orders · ${rupees(r.online.sales)}` },
            { name: "Cash on delivery", value: r.cod.sales, note: `${r.cod.orders} orders · ${rupees(r.cod.sales)}` },
          ].filter((x) => x.value > 0)} />
          <p className="hint mt-3">Cancelled: {r.cancelled} · Refunded: {r.refunded}</p>
        </div>
        <div className="card">
          <h2>Best customers</h2>
          <BarList empty="No orders." rows={r.customerList.slice(0, 10).map((c) => ({ name: c.name, value: c.sales, note: `${c.qty} orders · ${rupees(c.sales)}` }))} />
        </div>
      </div>

      <div className="card mt-4">
        <h2>Download these days (CSV)</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="ghost" href={link("days")} download>Sales by day</a>
          <a className="ghost" href={link("products")} download>Products</a>
          <a className="ghost" href={link("states")} download>States</a>
          <a className="ghost" href={link("customers")} download>Customers</a>
        </div>
      </div>
    </>
  );
}
