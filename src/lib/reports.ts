// The Reports page's numbers for any range of days, worked out from order rows. No server imports, so the unit tests can run it.
import { counts, type StatRow } from "./stats.ts";

export type ReportRow = StatRow & { state: string; shipping_fee: number };

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;
export const MAX_DAYS = 366;

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const dayOf = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
const startOf = (day: string) => Date.parse(`${day}T00:00:00Z`) - IST;

/** The days asked for (YYYY-MM-DD, India time), or the last 30 days ending today when they are missing or wrong. */
export function reportRange(from: unknown, to: unknown, now: Date) {
  const today = dayOf(now.getTime());
  let end = isDay(to) && to <= today ? to : today;
  let start = isDay(from) ? from : dayOf(startOf(end) - 29 * DAY);
  if (start > end) [start, end] = [end, start];
  if ((startOf(end) - startOf(start)) / DAY >= MAX_DAYS) start = dayOf(startOf(end) - (MAX_DAYS - 1) * DAY);
  return { from: start, to: end, gte: new Date(startOf(start)).toISOString(), lt: new Date(startOf(end) + DAY).toISOString() };
}

function tally<T>(items: T[], key: (t: T) => string, amount: (t: T) => number, qty: (t: T) => number) {
  const map = new Map<string, { name: string; sales: number; qty: number }>();
  for (const t of items) {
    const g = map.get(key(t)) ?? { name: key(t), sales: 0, qty: 0 };
    g.sales += amount(t); g.qty += qty(t);
    map.set(key(t), g);
  }
  return [...map.values()].sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name));
}

export function report(rows: ReportRow[], from: string, to: string) {
  const sales = rows.filter(counts);
  const total = sales.reduce((n, o) => n + o.total, 0);
  const perDay = new Map<string, { sales: number; orders: number }>();
  for (const o of sales) {
    const k = dayOf(Date.parse(o.created_at));
    const d = perDay.get(k) ?? { sales: 0, orders: 0 };
    d.sales += o.total; d.orders++;
    perDay.set(k, d);
  }
  const days: { day: string; sales: number; orders: number }[] = [];
  for (let t = startOf(from); t <= startOf(to); t += DAY) {
    const day = dayOf(t);
    days.push({ day, ...(perDay.get(day) ?? { sales: 0, orders: 0 }) });
  }
  const lines = sales.flatMap((o) => o.order_items);
  const cash = sales.filter((o) => o.payment_method === "cod");
  const phones = new Map<string, number>();
  for (const o of sales) phones.set(o.phone, (phones.get(o.phone) ?? 0) + 1);
  return {
    orders: sales.length,
    sales: total,
    aov: sales.length ? Math.round(total / sales.length) : 0,
    shipping: sales.reduce((n, o) => n + o.shipping_fee, 0),
    pieces: lines.reduce((n, l) => n + l.qty, 0),
    cancelled: rows.filter((o) => o.status === "cancelled").length,
    refunded: rows.filter((o) => o.payment_status === "refunded").length,
    cod: { orders: cash.length, sales: cash.reduce((n, o) => n + o.total, 0) },
    online: { orders: sales.length - cash.length, sales: total - cash.reduce((n, o) => n + o.total, 0) },
    customers: phones.size,
    repeat: [...phones.values()].filter((n) => n > 1).length,
    days,
    products: tally(lines, (l) => l.product_name, (l) => l.qty * l.unit_price, (l) => l.qty),
    states: tally(sales, (o) => o.state || "Unknown", (o) => o.total, () => 1),
    customerList: tally(sales, (o) => o.phone, (o) => o.total, () => 1),
  };
}

/** What the Reports page and its downloads read from each order. */
export const REPORT_COLUMNS = "total, status, payment_status, payment_method, phone, created_at, state, shipping_fee, order_items(product_id, product_name, qty, unit_price)";
