// Order status steps, search, customer messages, order lookup and the settings form.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { canCancel, canSetPayment, courierInput, customerMessage, lookupInput, monthStart, nextSteps, searchTerm, when, type PaymentStatus, type Status } from "../../src/lib/orders.ts";
import { shippingFor } from "../../src/lib/cart.ts";
import { parseSettings } from "../../src/lib/settings.ts";

const STATUSES: Status[] = ["pending_payment", "placed", "packed", "shipped", "delivered", "cancelled"];
const PAYMENTS: PaymentStatus[] = ["pending", "paid", "cod_pending", "cod_collected", "refunded"];

describe("status steps", () => {
  test("move forward only, never from an unpaid, finished or cancelled order", () => {
    assert.deepEqual(STATUSES.map(nextSteps), [[], ["packed", "shipped"], ["shipped"], ["delivered"], [], []]);
  });
  test("can cancel anything not delivered or already cancelled", () => {
    assert.deepEqual(STATUSES.filter(canCancel), ["pending_payment", "placed", "packed", "shipped"]);
  });
  test("cash is collected only on a shipped or delivered cash order", () => {
    for (const s of STATUSES) for (const p of PAYMENTS) {
      assert.equal(canSetPayment("cod_collected", s, p), p === "cod_pending" && (s === "shipped" || s === "delivered"), `${s} ${p}`);
    }
  });
  test("refunds only money that was received", () => {
    for (const s of STATUSES) for (const p of PAYMENTS) {
      assert.equal(canSetPayment("refunded", s, p), p === "paid" || p === "cod_collected", `${s} ${p}`);
    }
  });
});

describe("admin search", () => {
  test("reads order numbers", () => {
    for (const q of [" li-1004 ", "LI 1004", "li1004", "1004"]) assert.deepEqual(searchTerm(q), { number: "LI-1004" }, q);
    for (const q of ["LI-7KX4PQ", "li 7kx4pq", "7kx4pq", " 7KX4PQ "]) assert.deepEqual(searchTerm(q), { number: "LI-7KX4PQ" }, q);
  });
  test("reads parts of phone numbers", () => {
    assert.deepEqual(searchTerm("98765"), { phone: "98765" });
    assert.deepEqual(searchTerm("+91 98765 43210"), { phone: "9876543210" });
  });
  test("ignores text that could be a database pattern", () => {
    for (const q of ["  ", "%_,)", "abc", ""]) assert.equal(searchTerm(q), null, q);
    assert.deepEqual(searchTerm("9%8_7"), { phone: "987" });
  });
});

describe("customer message", () => {
  const order = { customer_name: " Asha  Patel", order_number: "LI-1003", status: "shipped" as Status, total: 227900, courier_name: "DTDC", tracking_number: "D123", tracking_url: "https://t.example/D123" };
  test("uses the first name and every courier detail", () => {
    assert.equal(customerMessage(order, "Look In"), "Hi Asha, your Look In order LI-1003 has been shipped via DTDC.\nTracking number: D123\nTrack it: https://t.example/D123");
  });
  test("leaves out missing courier details", () => {
    assert.equal(customerMessage({ ...order, courier_name: "", tracking_number: "", tracking_url: "" }, "Look In"), "Hi Asha, your Look In order LI-1003 has been shipped.");
  });
  test("has a message for every status", () => {
    for (const status of STATUSES) assert.match(customerMessage({ ...order, status }, "Look In"), /LI-1003/, status);
  });
});

describe("dates in India", () => {
  test("a month starts at midnight in India", () => {
    assert.equal(monthStart(new Date("2026-11-30T18:40:00Z")).toISOString(), "2026-11-30T18:30:00.000Z");
    assert.equal(monthStart(new Date("2026-11-30T18:20:00Z")).toISOString(), "2026-10-31T18:30:00.000Z");
    assert.equal(monthStart(new Date("2026-01-01T00:00:00Z")).toISOString(), "2025-12-31T18:30:00.000Z");
  });
  test("times show in India's clock", () => assert.match(when("2026-11-29T20:00:00Z"), /30 Nov/));
});

describe("courier fields", () => {
  const parse = (tracking_url: string) => courierInput.safeParse({ courier_name: "", tracking_number: "", tracking_url }).success;
  test("accepts blank and web links only", () => {
    assert.equal(parse(""), true);
    assert.equal(parse("https://x.example/1"), true);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://x", "x.example", "//x.example"]) assert.equal(parse(bad), false, bad);
  });
});

describe("order lookup", () => {
  test("understands every way of writing the number", () => {
    for (const number of ["li-1001", "LI1001", "1001", " li 1001 "]) assert.equal(lookupInput.parse({ number, phone: "+91 9876543210" }).number, "LI-1001", number);
    for (const number of ["li-7kx4pq", "LI7KX4PQ", "7kx4pq", " li 7KX4PQ "]) assert.equal(lookupInput.parse({ number, phone: "9876543210" }).number, "LI-7KX4PQ", number);
  });
  test("refuses short numbers, long numbers, patterns and bad phones", () => {
    for (const number of ["LI-1", "LI-1234567890", "LI-%", "LI-10*1", "", "LI-7KX4P", "LI-7KX4PQR", "LI-OOOOOO", "LI-7KX4P%"]) assert.equal(lookupInput.safeParse({ number, phone: "9876543210" }).success, false, number);
    for (const phone of ["123", "", "98765"]) assert.equal(lookupInput.safeParse({ number: "LI-1001", phone }).success, false, phone);
    assert.equal(lookupInput.safeParse({ number: null, phone: null }).success, false);
  });
});

const good: Record<string, string> = {
  shop_name: "Look In", whatsapp_number: "98765 43210", contact_phone: "", contact_email: "", shop_address: "", instagram_url: "",
  announcement_text: "", service_1: "A", service_2: "", service_3: "", service_4: "", shipping_fee: "80", free_shipping_threshold: "",
  exchange_policy: "", alert_email: "owner@example.com", state_fees: "", gst_rate: "5",
  size_chart: JSON.stringify({ unit: "in", columns: ["Bust"], rows: [{ size: "M", values: [38] }] }),
};
const settings = (change: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...good, ...change })) form.set(k, v);
  return parseSettings(form);
};

describe("state fees and GST in settings", () => {
  test("reads state fees in rupees, any case, and refuses the rest", () => {
    const ok = settings({ state_fees: "kerala = 120\nAssam: 150.50\n\n" });
    assert.deepEqual(ok.data?.public.state_fees, { Kerala: 12000, Assam: 15050 });
    for (const bad of ["Narnia = 100", "Kerala 120", "Kerala = -5", "Kerala = 1\nKerala = 2"]) assert.ok(settings({ state_fees: bad }).error, bad);
    assert.ok(settings({ gst_rate: "29" }).error);
    assert.ok(settings({ gst_rate: "five" }).error);
    assert.equal(settings({ gst_rate: "0" }).data?.public.gst_rate, 0);
  });
  test("the cart charges a state its own fee, and free shipping still wins", () => {
    const r = { shippingFee: 8000, freeShippingThreshold: 200000, codEnabled: true, stateFees: { Kerala: 12000 } };
    assert.equal(shippingFor(100000, r, "Kerala"), 12000);
    assert.equal(shippingFor(100000, r, "Gujarat"), 8000);
    assert.equal(shippingFor(100000, r), 8000);
    assert.equal(shippingFor(200000, r, "Kerala"), 0);
    assert.equal(shippingFor(100000, r, "constructor"), 8000); // not a state, and not an inherited property
  });
});

describe("settings form", () => {
  test("turns rupees into paise and keeps public apart from private", () => {
    assert.equal(settings().data?.public.shipping_fee, 8000);
    assert.equal(settings({ shipping_fee: "80.50" }).data?.public.shipping_fee, 8050);
    assert.equal(settings().data?.public.free_shipping_threshold, null);
    assert.equal(settings({ free_shipping_threshold: "1999" }).data?.public.free_shipping_threshold, 199900);
    // cash on delivery has its own switch: saving this form must never change it
    assert.equal("cod_enabled" in settings({ cod_enabled: "on" }).data!.public, false);
    assert.equal(settings({ order_alerts_enabled: "on" }).data?.private.order_alerts_enabled, true);
    assert.deepEqual(settings().data?.public.service_strip, ["A", "", "", ""]);
    assert.equal("alert_email" in settings().data!.public, false);
  });
  test("refuses bad values", () => {
    const refused: Record<string, string>[] = [
      { shop_name: " " }, { shipping_fee: "-1" }, { shipping_fee: "" }, { shipping_fee: "1,000" }, { free_shipping_threshold: "0" },
      { instagram_url: "http://x.com" }, { instagram_url: "javascript:1" }, { whatsapp_number: "call me" }, { alert_email: "" },
      { contact_email: "nope" }, { size_chart: "{" }, { shop_name: "x".repeat(61) },
    ];
    for (const bad of refused) assert.ok(settings(bad).error, JSON.stringify(bad));
  });
});
