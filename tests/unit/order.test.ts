// Cart totals, checkout fields and payment signatures.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, test } from "node:test";
import { MAX_COD_PIECES, MAX_LINES, MAX_QTY, priceCart, rupees, shippingFor, type CartVariant, type Rules } from "../../src/lib/cart.ts";
import { clientIp, mergeItems, orderInput, paymentProof, signedBy } from "../../src/lib/order.ts";
import { tidyPhone } from "../../src/lib/phone.ts";

const v = (price: number, stock: number, cod = true): CartVariant =>
  ({ productId: "p", name: "Kurta", slug: "kurta", size: "M", colour: "Red", stock, price, cod, photo: null });
const variants = { a: v(100000, 3), b: v(50000, 1, false), c: v(1000, 10), gone: v(1000, 0) };
const rules: Rules = { shippingFee: 8000, freeShippingThreshold: 200000, codEnabled: true };
const cart = (items: [string, number][], r = rules) => priceCart(items.map(([variantId, qty]) => ({ variantId, qty })), variants, r);

describe("cart totals", () => {
  test("adds price and shipping", () => {
    const c = cart([["a", 1]]);
    assert.deepEqual([c.subtotal, c.shipping, c.total], [100000, 8000, 108000]);
  });
  test("ships free at the threshold exactly, charges one paisa below", () => {
    assert.equal(shippingFor(200000, rules), 0);
    assert.equal(shippingFor(199999, rules), 8000);
    assert.equal(shippingFor(10_000_000, { ...rules, freeShippingThreshold: null }), 8000);
  });
  test("charges nothing on an empty cart", () => {
    const c = cart([]);
    assert.deepEqual([c.subtotal, c.shipping, c.total, c.problem], [0, 0, 0, "Your cart is empty."]);
  });
  test("flags more than the stock, gone sizes and unknown ids", () => {
    assert.match(cart([["a", 4]]).problem, /Only 3 left/);
    assert.match(cart([["gone", 1]]).problem, /No longer available/);
    assert.match(cart([["nope", 1]]).problem, /No longer available/);
    assert.match(cart([["__proto__", 1]]).problem, /No longer available/);
    assert.match(cart([["constructor", 1]]).problem, /No longer available/);
    assert.equal(cart([["gone", 1]]).total, 0);
  });
  test("exactly the stock is fine", () => assert.equal(cart([["a", 3]]).problem, ""));
  test("writes rupees the Indian way", () => {
    assert.equal(rupees(12345600), "₹1,23,456");
    assert.equal(rupees(129950), "₹1,299.5");
    assert.equal(rupees(0), "₹0");
  });
});

describe("cash on delivery rules", () => {
  test("off for the whole shop", () => assert.match(cart([["a", 1]], { ...rules, codEnabled: false }).codBlock, /right now/));
  test("off for one kurti blocks the cart", () => assert.match(cart([["a", 1], ["b", 1]]).codBlock, /not available for/));
  test(`allows ${MAX_COD_PIECES} pieces, refuses one more, across lines`, () => {
    assert.equal(cart([["c", MAX_COD_PIECES]]).codBlock, "");
    assert.match(cart([["c", MAX_COD_PIECES - 1], ["a", 2]]).codBlock, /pieces/);
  });
});

const id = "00000000-0000-4000-8000-000000000001";
const customer = { name: "Asha", phone: "+91 98765-43210", email: "", address1: "12 Garden Road", address2: "", city: "Surat", state: "Gujarat", pincode: "395001", notes: "" };
const good = { items: [{ variantId: id, qty: 1 }], customer, paymentMethod: "cod", expectedTotal: 108000 };
const ok = (change: object) => orderInput.safeParse({ ...good, ...change }).success;
const okCustomer = (change: object) => ok({ customer: { ...customer, ...change } });

describe("checkout form", () => {
  test("accepts a normal order and tidies the phone", () => assert.equal(orderInput.parse(good).customer.phone, "9876543210"));
  test("accepts every way of writing a phone number", () => {
    for (const phone of ["098765 43210", "919876543210", "9876543210", "+91(98765)43210"]) assert.equal(tidyPhone(phone), "9876543210", phone);
  });
  test("refuses phones that are not Indian mobiles", () => {
    for (const phone of ["12345", "5876543210", "98765432101", "abcdefghij", "", "+1 650 555 0100"]) assert.equal(okCustomer({ phone }), false, phone);
  });
  test("refuses quantities outside 1 to the maximum", () => {
    for (const qty of [0, -1, 1.5, MAX_QTY + 1, Infinity, NaN, "1"]) assert.equal(ok({ items: [{ variantId: id, qty }] }), false, String(qty));
    assert.equal(ok({ items: [{ variantId: id, qty: MAX_QTY }] }), true);
  });
  test("refuses an empty cart, too many lines and bad ids", () => {
    assert.equal(ok({ items: [] }), false);
    assert.equal(ok({ items: Array(MAX_LINES + 1).fill({ variantId: id, qty: 1 }) }), false);
    assert.equal(ok({ items: [{ variantId: "1 or 1=1", qty: 1 }] }), false);
  });
  test("refuses bad address fields", () => {
    for (const change of [{ pincode: "012345" }, { pincode: "3950011" }, { state: "Mars" }, { name: " " }, { name: "A" }, { email: "x@" }, { address1: "" }, { city: " " },
      { name: "x".repeat(81) }, { notes: "x".repeat(301) }, { address1: "x".repeat(161) }]) {
      assert.equal(okCustomer(change), false, JSON.stringify(change));
    }
  });
  test("keeps unicode names and addresses", () => assert.equal(okCustomer({ name: "आशा पटेल", city: "सूरत" }), true));
  test("refuses made-up payment methods and totals", () => {
    assert.equal(ok({ paymentMethod: "free" }), false);
    for (const expectedTotal of [-1, 1.5, "108000", null]) assert.equal(ok({ expectedTotal }), false);
  });
  test("refuses anything that is not an object", () => {
    for (const input of [null, undefined, "x", 4, []]) assert.equal(orderInput.safeParse(input).success, false);
  });
  test("merges repeated sizes into one line", () => {
    assert.deepEqual(mergeItems([{ variantId: "a", qty: 1 }, { variantId: "b", qty: 2 }, { variantId: "a", qty: 3 }]), [{ variantId: "a", qty: 4 }, { variantId: "b", qty: 2 }]);
  });
});

describe("payment signature", () => {
  const sig = createHmac("sha256", "secret").update("order_1|pay_1").digest("hex");
  test("accepts only the exact message and secret", () => {
    assert.equal(signedBy("secret", "order_1|pay_1", sig), true);
    assert.equal(signedBy("secret", "order_1|pay_2", sig), false);
    assert.equal(signedBy("other", "order_1|pay_1", sig), false);
  });
  test("rejects empty, short, long and unicode signatures without throwing", () => {
    for (const bad of ["", "a", sig.slice(0, -1), sig + "0", "é".repeat(64), "é".repeat(32)]) assert.equal(signedBy("secret", "order_1|pay_1", bad), false, bad);
  });
  test("requires all three fields of a payment proof", () => {
    assert.equal(paymentProof.safeParse({ razorpay_order_id: "o", razorpay_payment_id: "p" }).success, false);
    assert.equal(paymentProof.safeParse({ razorpay_order_id: "o".repeat(65), razorpay_payment_id: "p", razorpay_signature: "s" }).success, false);
  });
});

describe("what the database cannot store is refused at the door", () => {
  const input = (change: Record<string, string>) => orderInput.safeParse({
    items: [{ variantId: "00000000-0000-4000-8000-00000000000a", qty: 1 }], paymentMethod: "cod", expectedTotal: 1,
    customer: { name: "Asha Patel", phone: "9876543210", email: "", address1: "12 Garden Road", address2: "", city: "Surat", state: "Gujarat", pincode: "395001", notes: "", ...change },
  });
  test("a normal order, with a note on two lines, is accepted", () => assert.ok(input({ notes: "Ring twice\nThank you" }).success));
  test("hidden control characters are refused in every field", () => {
    for (const field of ["name", "phone", "email", "address1", "address2", "city", "notes"]) {
      assert.equal(input({ [field]: "Asha\u0000 Patel" }).success, false, field);
    }
  });
  test("very long email and phone values are refused", () => {
    assert.equal(input({ email: `${"a".repeat(200)}@example.test` }).success, false);
    assert.equal(input({ phone: `9876543210${" ".repeat(100)}` }).success, false);
  });
  test("the checkout attempt id must be an id or absent", () => {
    const base = input({}).data!;
    assert.ok(orderInput.safeParse({ ...base, attempt: "00000000-0000-4000-8000-0000000000aa" }).success);
    assert.equal(orderInput.safeParse({ ...base, attempt: "1; drop table orders" }).success, false);
  });
});

describe("visitor address", () => {
  test("is the one the nearest proxy added, not one the visitor typed in front of it", () => {
    assert.equal(clientIp("203.0.113.7"), "203.0.113.7");
    assert.equal(clientIp("1.1.1.1, 203.0.113.7"), "203.0.113.7");
  });
  test("is 'unknown' without one", () => {
    for (const header of [null, "", "  "]) assert.equal(clientIp(header), "unknown");
  });
});
