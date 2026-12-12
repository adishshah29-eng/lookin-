// The dashboard's numbers: what counts as a sale, the comparison period, the day-by-day series.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { change, rangeFor, summarize, type StatRow } from "../../src/lib/stats.ts";

// noon in India on 2026-12-12
const now = new Date("2026-12-12T06:30:00Z");
const row = (daysAgo: number, o: Partial<StatRow> = {}): StatRow => ({
  total: 1000, status: "delivered", payment_status: "paid", payment_method: "online", phone: "9000000001",
  created_at: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
  order_items: [{ product_id: "p1", product_name: "Anarkali", qty: 1, unit_price: 1000 }], ...o,
});
const cats = new Map([["p1", "Anarkali"]]);

describe("dashboard numbers", () => {
  test("only placed orders are sales: not unpaid, cancelled or refunded", () => {
    const s = summarize([row(0), row(0, { status: "pending_payment" }), row(0, { status: "cancelled" }), row(0, { payment_status: "refunded" })], "7d", now, cats);
    assert.equal(s.orders, 1);
    assert.equal(s.sales, 1000);
    assert.deepEqual(s.unpaid, { count: 1, value: 1000 });
  });
  test("the earlier period is the same number of days just before", () => {
    const s = summarize([row(1), row(8, { total: 500 }), row(20)], "7d", now, cats);
    assert.deepEqual([s.orders, s.before.orders, s.before.sales], [1, 1, 500]);
  });
  test("the series has one entry per day, with empty days at zero", () => {
    const s = summarize([row(0), row(0), row(2)], "7d", now, cats);
    assert.equal(s.series.length, 7);
    assert.deepEqual(s.series.map((d) => d.orders), [0, 0, 0, 0, 1, 0, 2]);
  });
  test("a day starts at midnight in India, not UTC", () => {
    // 00:30 in India on the 12th is 19:00 UTC on the 11th: still today
    const early = new Date("2026-12-11T19:00:00Z");
    const s = summarize([{ ...row(0), created_at: early.toISOString() }], "today", new Date("2026-12-12T06:30:00Z"), cats);
    assert.equal(s.orders, 1);
    assert.equal(rangeFor("today", now).days, 1);
  });
  test("top products, categories, cash share and returning customers", () => {
    const s = summarize([row(2, { phone: "9" }), row(0, { phone: "9", payment_method: "cod" }), row(0, { phone: "8" })], "7d", now, cats);
    assert.equal(s.top[0].qty, 3);
    assert.equal(s.categories[0].name, "Anarkali");
    assert.equal(s.cash, 1);
    assert.equal(s.returning, 1);
  });
  test("change is a percent, or null with nothing to compare", () => {
    assert.equal(change(150, 100), 50);
    assert.equal(change(50, 100), -50);
    assert.equal(change(5, 0), null);
  });
});
