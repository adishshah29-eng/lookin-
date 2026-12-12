// The hand-typed order form and the return form: what they accept, and how the lines are put together.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readManualOrder, readReturn } from "../../src/lib/manual.ts";

const A = "11111111-1111-4111-8111-11111111111a";
const B = "11111111-1111-4111-8111-11111111111b";
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    name: "Asha Patel", phone: "+91 98765 43210", email: "", address1: "12 Garden Road", address2: "", city: "Surat", state: "Gujarat",
    pincode: "395001", notes: "", payment: "cod", shipping: "80", variant_0: A, qty_0: "1", ...fields,
  })) f.set(k, v);
  return f;
};

describe("order typed in by hand", () => {
  test("accepts a good form, tidies the phone and turns rupees into paise", () => {
    const r = readManualOrder(form({ price_0: "1299.50" }));
    assert.ok(r.ok);
    assert.equal(r.data.customer.phone, "9876543210");
    assert.equal(r.data.shipping, 8000);
    assert.deepEqual(r.data.lines, [{ variant_id: A, qty: 1, unit_price: 129950 }]);
  });
  test("the same size twice adds up; empty lines are ignored; no price means the product's", () => {
    const r = readManualOrder(form({ variant_1: A, qty_1: "2", variant_2: B, qty_2: "", variant_3: "" }));
    assert.ok(r.ok);
    assert.deepEqual(r.data.lines, [{ variant_id: A, qty: 3 }, { variant_id: B, qty: 1 }]);
  });
  test("refuses what the database would", () => {
    for (const bad of [{ phone: "12345" }, { pincode: "0123" }, { payment: "gift" }, { shipping: "-5" }, { qty_0: "0" }, { qty_0: "21" }, { price_0: "0" }, { price_0: "abc" }, { variant_0: "" }] as Record<string, string>[]) {
      assert.equal(readManualOrder(form(bad)).ok, false, JSON.stringify(bad));
    }
  });
});

describe("return form", () => {
  const f = (fields: Record<string, string>) => { const d = new FormData(); for (const [k, v] of Object.entries(fields)) d.set(k, v); return d; };
  test("collects the pieces that came back, in rupees, with the restock tick", () => {
    const r = readReturn(f({ kind: "exchange", reason: " too small ", refund: "500", restock: "on", [`qty_${A}`]: "1", [`qty_${B}`]: "0" }), [A, B]);
    assert.ok(r.ok);
    assert.deepEqual(r.data, { kind: "exchange", reason: "too small", refund: 50000, restock: true, lines: [{ item_id: A, qty: 1 }] });
  });
  test("needs a kind and at least one piece", () => {
    assert.equal(readReturn(f({ kind: "return" }), [A]).ok, false);
    assert.equal(readReturn(f({ kind: "sale", [`qty_${A}`]: "1" }), [A]).ok, false);
    assert.equal(readReturn(f({ kind: "return", refund: "x", [`qty_${A}`]: "1" }), [A]).ok, false);
  });
});

import { customerSearch, isPhone, segmentKey, sortOf } from "../../src/lib/customers.ts";

describe("customer search and groups", () => {
  test("a # looks up a tag, digits a phone, words a name", () => {
    assert.deepEqual(customerSearch("#VIP"), { tag: "VIP" });
    assert.deepEqual(customerSearch("+91 98765 43210"), { phone: "9876543210" });
    assert.deepEqual(customerSearch("98765"), { phone: "98765" });
    assert.deepEqual(customerSearch("Asha"), { name: "Asha" });
    assert.deepEqual(customerSearch("50%_off"), { name: "50off" });
    assert.equal(customerSearch("  "), null);
    assert.equal(customerSearch("#"), null);
  });
  test("unknown groups and sorts fall back, phones are checked", () => {
    assert.equal(segmentKey("nonsense"), "all");
    assert.equal(segmentKey("repeat"), "repeat");
    assert.equal(sortOf("nonsense")[0], "recent");
    assert.equal(isPhone("9876543210"), true);
    assert.equal(isPhone("5876543210"), false);
    assert.equal(isPhone("98765432101"), false);
  });
});

import { readPost } from "../../src/lib/postform.ts";

describe("blog editor form", () => {
  const f = (over: Record<string, string>) => {
    const d = new FormData();
    for (const [k, v] of Object.entries({ title: "Choosing a kurti", description: "How to choose.", category: "Size and fit", author: "Look In", body: "Hello", ...over })) d.set(k, v);
    return d;
  };
  test("makes the address from the title, uses today when the date is empty, and reads the publish tick", () => {
    const r = readPost(f({ published: "on" }), "2026-12-14");
    assert.ok(r.ok);
    assert.deepEqual([r.data.slug, r.data.published_on, r.data.published], ["choosing-a-kurti", "2026-12-14", true]);
    const draft = readPost(f({ slug: "My Own Address!" }), "2026-12-14");
    assert.ok(draft.ok);
    assert.deepEqual([draft.data.slug, draft.data.published], ["my-own-address", false]);
  });
  test("refuses what the database would", () => {
    for (const bad of [{ title: "" }, { title: "x".repeat(121) }, { description: "two\nlines" }, { published_on: "2026-02-30" }, { published_on: "tomorrow" }, { title: "!!!", slug: "" }, { body: "x".repeat(60001) }] as Record<string, string>[]) {
      assert.equal(readPost(f(bad), "2026-12-14").ok, false, JSON.stringify(bad));
    }
  });
});
