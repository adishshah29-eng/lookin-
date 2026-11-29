// `npm run order:check`
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { priceCart, type CartVariant, type Rules } from "./cart.ts";
import { mergeItems, orderInput, signedBy } from "./order.ts";

const v = (price: number, stock: number, cod = true): CartVariant =>
  ({ productId: "p", name: "Kurta", slug: "kurta", size: "M", colour: "Red", stock, price, cod, photo: null });
const variants = { a: v(100000, 3), b: v(50000, 1, false), gone: v(1000, 0) };
const rules: Rules = { shippingFee: 8000, freeShippingThreshold: 200000, codEnabled: true };
const cart = (items: [string, number][], r = rules) => priceCart(items.map(([variantId, qty]) => ({ variantId, qty })), variants, r);

assert.deepEqual([cart([["a", 1]]).subtotal, cart([["a", 1]]).shipping, cart([["a", 1]]).total], [100000, 8000, 108000]);
assert.equal(cart([["a", 2]]).shipping, 0); // reaching the threshold ships free
assert.equal(cart([["a", 2]], { ...rules, freeShippingThreshold: null }).shipping, 8000);
assert.equal(cart([["a", 1]]).problem, "");
assert.equal(cart([["a", 1]]).codBlock, "");
assert.match(cart([["a", 4]]).problem, /Only 3 left/);
assert.match(cart([["gone", 1]]).problem, /No longer available/);
assert.match(cart([["nope", 1]]).problem, /No longer available/);
assert.match(cart([["__proto__", 1]]).problem, /No longer available/);
assert.equal(cart([["gone", 1]]).total, 0);
assert.match(cart([["a", 1], ["b", 1]]).codBlock, /not available for/);
assert.match(cart([["a", 1]], { ...rules, codEnabled: false }).codBlock, /right now/);
const many = { ...variants, c: v(1000, 10) };
assert.equal(priceCart([{ variantId: "c", qty: 4 }], many, rules).codBlock, "");
assert.match(priceCart([{ variantId: "c", qty: 3 }, { variantId: "a", qty: 2 }], many, rules).codBlock, /up to 4 pieces/);
assert.equal(cart([]).problem, "Your cart is empty.");

const id = "00000000-0000-4000-8000-000000000001";
const good = {
  items: [{ variantId: id, qty: 1 }],
  customer: { name: "Asha", phone: "+91 98765-43210", email: "", address1: "12 Garden Road", address2: "", city: "Surat", state: "Gujarat", pincode: "395001", notes: "" },
  paymentMethod: "cod", expectedTotal: 108000,
};
assert.equal(orderInput.parse(good).customer.phone, "9876543210");
for (const phone of ["098765 43210", "919876543210", "9876543210"]) {
  assert.equal(orderInput.parse({ ...good, customer: { ...good.customer, phone } }).customer.phone, "9876543210");
}
const bad = (change: object) => assert.equal(orderInput.safeParse({ ...good, ...change }).success, false, JSON.stringify(change));
const badCustomer = (change: object) => bad({ customer: { ...good.customer, ...change } });
bad({ items: [] });
bad({ items: [{ variantId: id, qty: 0 }] });
bad({ items: [{ variantId: id, qty: 1.5 }] });
bad({ items: [{ variantId: id, qty: 11 }] });
bad({ paymentMethod: "free" });
bad({ expectedTotal: -1 });
for (const change of [{ phone: "12345" }, { phone: "5876543210" }, { pincode: "012345" }, { state: "Mars" }, { name: " " }, { email: "x@" }, { address1: "" }]) badCustomer(change);

assert.deepEqual(mergeItems([{ variantId: "a", qty: 1 }, { variantId: "b", qty: 2 }, { variantId: "a", qty: 3 }]), [{ variantId: "a", qty: 4 }, { variantId: "b", qty: 2 }]);

const sig = createHmac("sha256", "secret").update("order_1|pay_1").digest("hex");
assert.equal(signedBy("secret", "order_1|pay_1", sig), true);
assert.equal(signedBy("secret", "order_1|pay_2", sig), false);
assert.equal(signedBy("other", "order_1|pay_1", sig), false);
assert.equal(signedBy("secret", "order_1|pay_1", ""), false);

console.log("order checks passed");
