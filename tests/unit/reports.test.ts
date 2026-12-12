import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { report, reportRange, type ReportRow } from "../../src/lib/reports.ts";

const row = (over: Partial<ReportRow>): ReportRow => ({
  total: 100000, status: "placed", payment_status: "paid", payment_method: "online", phone: "9000000001", created_at: "2026-12-10T06:00:00Z",
  state: "Gujarat", shipping_fee: 8000, order_items: [{ product_id: "a", product_name: "Indigo", qty: 2, unit_price: 46000 }], ...over,
});

describe("reports", () => {
  test("range falls back to the last 30 days, swaps a backwards range and caps the length", () => {
    const now = new Date("2026-12-14T10:00:00Z");
    assert.deepEqual([reportRange(undefined, undefined, now).from, reportRange(undefined, undefined, now).to], ["2025-11-15".replace("2025-11-15", "2026-11-15"), "2026-12-14"]);
    const swapped = reportRange("2026-12-10", "2026-12-01", now);
    assert.deepEqual([swapped.from, swapped.to], ["2026-12-01", "2026-12-10"]);
    assert.equal(reportRange("2020-01-01", "2026-12-14", now).from, "2025-12-14");
    assert.equal(reportRange("2026-02-31", "2026-12-20", now).to, "2026-12-14"); // not a day, and not the future
  });

  test("counts sales only, by day, product, state and payment, and ignores unpaid, cancelled and refunded", () => {
    const r = report([
      row({}),
      row({ payment_method: "cod", phone: "9000000002", state: "Kerala", total: 50000, shipping_fee: 0, created_at: "2026-12-11T20:00:00Z", order_items: [{ product_id: "b", product_name: "Maroon", qty: 1, unit_price: 50000 }] }),
      row({ phone: "9000000001", created_at: "2026-12-12T06:00:00Z" }),
      row({ status: "pending_payment" }), row({ status: "cancelled" }), row({ payment_status: "refunded" }),
    ], "2026-12-10", "2026-12-13");
    assert.deepEqual([r.orders, r.sales, r.aov, r.shipping, r.pieces], [3, 250000, 83333, 16000, 5]);
    assert.deepEqual([r.cancelled, r.refunded, r.customers, r.repeat], [1, 1, 2, 1]);
    assert.deepEqual([r.cod, r.online], [{ orders: 1, sales: 50000 }, { orders: 2, sales: 200000 }]);
    // 20:00 UTC on the 11th is already the 12th in India
    assert.deepEqual(r.days.map((d) => [d.day, d.orders]), [["2026-12-10", 1], ["2026-12-11", 0], ["2026-12-12", 2], ["2026-12-13", 0]]);
    assert.deepEqual(r.products[0], { name: "Indigo", sales: 184000, qty: 4 });
    assert.deepEqual(r.states.map((s) => s.name), ["Gujarat", "Kerala"]);
  });

  test("an empty range is all zeros", () => {
    const r = report([], "2026-12-10", "2026-12-11");
    assert.deepEqual([r.orders, r.sales, r.aov, r.days.length], [0, 0, 0, 2]);
  });
});
