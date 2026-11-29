// `npm run orders:check`
import assert from "node:assert/strict";
import { canCancel, canSetPayment, courierInput, customerMessage, lookupInput, monthStart, nextSteps, searchTerm } from "./orders.ts";
import { parseSettings } from "./settings.ts";

assert.deepEqual(nextSteps("placed"), ["packed", "shipped"]);
assert.deepEqual(nextSteps("pending_payment"), []);
assert.deepEqual(nextSteps("delivered"), []);
assert.deepEqual(nextSteps("cancelled"), []);
assert.equal(canCancel("shipped"), true);
assert.equal(canCancel("delivered"), false);
assert.equal(canCancel("cancelled"), false);
assert.equal(canSetPayment("cod_collected", "delivered", "cod_pending"), true);
assert.equal(canSetPayment("cod_collected", "placed", "cod_pending"), false);
assert.equal(canSetPayment("cod_collected", "delivered", "paid"), false);
assert.equal(canSetPayment("refunded", "cancelled", "paid"), true);
assert.equal(canSetPayment("refunded", "cancelled", "pending"), false);

assert.deepEqual(searchTerm(" li-1004 "), { number: "LI-1004" });
assert.deepEqual(searchTerm("1004"), { number: "LI-1004" });
assert.deepEqual(searchTerm("98765"), { phone: "98765" });
assert.deepEqual(searchTerm("+91 98765 43210"), { phone: "9876543210" });
assert.equal(searchTerm("  "), null);
assert.equal(searchTerm("%_,)"), null);

const order = { customer_name: "Asha Patel", order_number: "LI-1003", status: "shipped" as const, total: 227900, courier_name: "DTDC", tracking_number: "D123", tracking_url: "" };
assert.equal(customerMessage(order, "Look In"), "Hi Asha, your Look In order LI-1003 has been shipped via DTDC.\nTracking number: D123");
assert.match(customerMessage({ ...order, status: "placed" }, "Look In"), /₹2,279/);

// 1 December 00:10 in India is still 30 November in UTC
assert.equal(monthStart(new Date("2026-11-30T18:40:00Z")).toISOString(), "2026-11-30T18:30:00.000Z");
assert.equal(monthStart(new Date("2026-11-30T18:20:00Z")).toISOString(), "2026-10-31T18:30:00.000Z");

assert.equal(courierInput.safeParse({ courier_name: "", tracking_number: "", tracking_url: "" }).success, true);
assert.equal(courierInput.safeParse({ courier_name: "", tracking_number: "", tracking_url: "javascript:alert(1)" }).success, false);

for (const number of ["li-1001", "LI1001", "1001", " li 1001 "]) assert.equal(lookupInput.parse({ number, phone: "+91 9876543210" }).number, "LI-1001", number);
assert.equal(lookupInput.safeParse({ number: "LI-1", phone: "9876543210" }).success, false);
assert.equal(lookupInput.safeParse({ number: "LI-1001", phone: "123" }).success, false);

const good: Record<string, string> = {
  shop_name: "Look In", whatsapp_number: "98765 43210", contact_phone: "", contact_email: "", shop_address: "", instagram_url: "",
  announcement_text: "", service_1: "A", service_2: "", service_3: "", service_4: "", shipping_fee: "80", free_shipping_threshold: "",
  exchange_policy: "", alert_email: "owner@example.com",
  size_chart: JSON.stringify({ unit: "in", columns: ["Bust"], rows: [{ size: "M", values: [38] }] }),
};
const settings = (change: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...good, ...change })) form.set(k, v);
  return parseSettings(form);
};
assert.equal(settings().data?.public.shipping_fee, 8000);
assert.equal(settings().data?.public.free_shipping_threshold, null);
assert.equal(settings({ shipping_fee: "0", free_shipping_threshold: "1999" }).data?.public.free_shipping_threshold, 199900);
assert.equal(settings().data?.public.cod_enabled, false);
assert.equal(settings({ cod_enabled: "on", order_alerts_enabled: "on" }).data?.private.order_alerts_enabled, true);
assert.deepEqual(settings().data?.public.service_strip, ["A", "", "", ""]);
const refused: Record<string, string>[] = [
  { shop_name: " " }, { shipping_fee: "-1" }, { free_shipping_threshold: "0" }, { instagram_url: "http://x.com" },
  { instagram_url: "javascript:1" }, { whatsapp_number: "call me" }, { alert_email: "" }, { size_chart: "{" },
];
for (const bad of refused) assert.ok(settings(bad).error, JSON.stringify(bad));

console.log("orders checks passed");
