// The admin dashboard's numbers, worked out from order rows. No server imports, so the unit tests can run it.

export type StatRow = {
  total: number; status: string; payment_status: string; payment_method: string; phone: string; created_at: string;
  order_items: { product_id: string; product_name: string; qty: number; unit_price: number }[];
};

export const RANGES = [["today", "Today", 1], ["7d", "7 days", 7], ["30d", "30 days", 30], ["90d", "90 days", 90]] as const;
export type RangeKey = (typeof RANGES)[number][0];
export const rangeKey = (v: unknown): RangeKey => RANGES.find((r) => r[0] === v)?.[0] ?? "7d";

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;
/** Midnight, India time, of the day `ms` falls in. */
const dayStart = (ms: number) => Math.floor((ms + IST) / DAY) * DAY - IST;
const dayKey = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);

/** The days asked for, ending today, and the same number of days before them for comparison. */
export function rangeFor(key: RangeKey, now: Date) {
  const days = RANGES.find((r) => r[0] === key)![2];
  const start = dayStart(now.getTime()) - (days - 1) * DAY;
  return { days, start, prevStart: start - days * DAY };
}

/** An order counts as a sale once it is placed: not unpaid, cancelled or refunded. */
export const counts = (o: StatRow) => o.status !== "pending_payment" && o.status !== "cancelled" && o.payment_status !== "refunded";
const sum = (rows: StatRow[]) => rows.reduce((n, o) => n + o.total, 0);
/** Percent change, or null when there was nothing before to compare with. */
export const change = (now: number, before: number) => (before === 0 ? null : Math.round(((now - before) / before) * 100));

/** Count and rupees for each key, biggest rupees first. */
function group<T>(items: T[], key: (t: T) => string, name: (t: T) => string, amount: (t: T) => number, qty: (t: T) => number) {
  const map = new Map<string, { name: string; sales: number; qty: number }>();
  for (const t of items) {
    const g = map.get(key(t)) ?? { name: name(t), sales: 0, qty: 0 };
    g.sales += amount(t); g.qty += qty(t);
    map.set(key(t), g);
  }
  return [...map.values()].sort((a, b) => b.sales - a.sales);
}

export function summarize(rows: StatRow[], key: RangeKey, now: Date, categoryOf: Map<string, string>) {
  const { days, start, prevStart } = rangeFor(key, now);
  const at = (o: StatRow) => Date.parse(o.created_at);
  const inRange = rows.filter((o) => at(o) >= start);
  const sales = inRange.filter(counts);
  const before = rows.filter((o) => at(o) >= prevStart && at(o) < start && counts(o));

  // shortcut: "returning" looks only at the orders fetched (this and the previous period), not the shop's whole history
  const seen = new Set<string>();
  let returning = 0;
  for (const o of [...rows].filter(counts).sort((a, b) => at(a) - at(b))) {
    if (at(o) >= start && seen.has(o.phone)) returning++;
    seen.add(o.phone);
  }

  const perDay = new Map<string, { sales: number; orders: number }>();
  for (const o of sales) {
    const d = perDay.get(dayKey(at(o))) ?? { sales: 0, orders: 0 };
    d.sales += o.total; d.orders++;
    perDay.set(dayKey(at(o)), d);
  }
  const series = Array.from({ length: days }, (_, i) => {
    const day = dayKey(start + i * DAY);
    return { day, ...(perDay.get(day) ?? { sales: 0, orders: 0 }) };
  });

  const lines = sales.flatMap((o) => o.order_items);
  const byStatus: Record<string, number> = {};
  for (const o of inRange) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
  const unpaid = inRange.filter((o) => o.status === "pending_payment");

  return {
    sales: sum(sales), orders: sales.length, aov: sales.length ? Math.round(sum(sales) / sales.length) : 0,
    before: { sales: sum(before), orders: before.length, aov: before.length ? Math.round(sum(before) / before.length) : 0 },
    cash: sales.filter((o) => o.payment_method === "cod").length,
    returning,
    series,
    top: group(lines, (l) => l.product_id, (l) => l.product_name, (l) => l.qty * l.unit_price, (l) => l.qty).slice(0, 5),
    categories: group(lines, (l) => categoryOf.get(l.product_id) ?? "Other", (l) => categoryOf.get(l.product_id) ?? "Other", (l) => l.qty * l.unit_price, (l) => l.qty),
    byStatus,
    unpaid: { count: unpaid.length, value: sum(unpaid) },
  };
}
