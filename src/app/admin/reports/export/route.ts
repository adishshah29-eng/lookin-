import { requireAdmin } from "@/lib/admin";
import { csv } from "@/lib/csv";
import { REPORT_COLUMNS, report, reportRange, type ReportRow } from "@/lib/reports";

const KINDS = ["days", "products", "states", "customers"] as const;

/** One part of a report as a spreadsheet file, for the days in the link. */
export async function GET(request: Request) {
  const db = await requireAdmin();
  const p = new URL(request.url).searchParams;
  const kind = KINDS.find((k) => k === p.get("kind"));
  if (!kind) return new Response("Unknown report.", { status: 400 });
  const range = reportRange(p.get("from"), p.get("to"), new Date());
  const orders: ReportRow[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await db.from("orders").select(REPORT_COLUMNS)
      .gte("created_at", range.gte).lt("created_at", range.lt).order("created_at").order("id").range(from, from + 999);
    if (error) return new Response(`Could not load the report: ${error.message}`, { status: 500 });
    orders.push(...(data as unknown as ReportRow[]));
    if (data.length < 1000) break;
  }
  const r = report(orders, range.from, range.to);
  const group = (label: string, list: { name: string; qty: number; sales: number }[], count: string): (string | number)[][] =>
    [[label, count, "Sales (₹)"], ...list.map((g) => [g.name, g.qty, g.sales / 100])];
  const rows = kind === "days" ? [["Day", "Orders", "Sales (₹)"], ...r.days.map((d) => [d.day, d.orders, d.sales / 100])]
    : kind === "products" ? group("Product", r.products, "Pieces sold")
    : kind === "states" ? group("State", r.states, "Orders")
    : group("Phone", r.customerList, "Orders");
  return new Response("\ufeff" + csv(rows), { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="look-in-${kind}-${range.from}-to-${range.to}.csv"`,
    "cache-control": "private, no-store",
  } });
}
