// The admin's product form rules and web addresses.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isJpeg, parseProduct, slugify } from "../../src/lib/product.ts";

const good: Record<string, string> = {
  name: "Kurta", slug: "", description: "", fabric: "", care: "", fit_notes: "", category_id: "",
  colour_name: "Red", colour_hex: "#b3121d", price: "1299.5", compare_at_price: "",
  variants: JSON.stringify([{ size: "M", stock: 2 }]), size_chart: "",
};
const parse = (change: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...good, ...change })) form.set(k, v);
  return parseProduct(form);
};
const sizes = (list: unknown) => ({ variants: JSON.stringify(list) });

describe("web addresses", () => {
  test("lowercase, plain letters, no stray dashes", () => assert.equal(slugify("  Maroon Anarkali — Éclat! "), "maroon-anarkali-eclat"));
  test("empty for scripts with no latin letters", () => assert.equal(slugify("कुर्ती"), ""));
  test("never longer than 60 and never ends in a dash", () => {
    const s = slugify("a".repeat(59) + " bbbb");
    assert.ok(s.length <= 60);
    assert.doesNotMatch(s, /-$/);
  });
});

describe("product form", () => {
  test("turns rupees into paise and fills the blanks", () => {
    const { data } = parse();
    assert.equal(data?.price, 129950);
    assert.equal(data?.compare_at_price, null);
    assert.equal(data?.colour_hex, undefined); // swatch not ticked
    assert.equal(data?.cod_available, false);
    assert.equal(data?.size_chart, null);
    assert.equal(data?.category_id, null);
    assert.equal(parse({ swatch: "on" }).data?.colour_hex, "#b3121d");
    assert.equal(parse({ is_active: "" }).data?.is_active, false);
    assert.equal(parse({ is_active: "on" }).data?.is_active, true);
  });
  test("refuses bad prices", () => {
    for (const price of ["0", "-5", "1e3", "", "abc", "12.345", "100000000"]) assert.ok(parse({ price }).error, price);
  });
  test("original price must be higher than the price", () => {
    assert.ok(parse({ compare_at_price: "1000" }).error);
    assert.ok(parse({ compare_at_price: "1299.5" }).error);
    assert.equal(parse({ compare_at_price: "1500" }).data?.compare_at_price, 150000);
  });
  test("refuses bad size lists", () => {
    for (const bad of [{ variants: "[]" }, { variants: "nope" }, sizes([{ size: "M", stock: 1.5 }]), sizes([{ size: "M", stock: -1 }]),
      sizes([{ size: "M", stock: 10000 }]), sizes([{ size: "", stock: 1 }]), sizes([{ size: "M", stock: 1 }, { size: "m ", stock: 1 }]),
      sizes([{ size: "M", stock: 1, id: "x" }]), sizes(Array.from({ length: 31 }, (_, i) => ({ size: `s${i}`, stock: 1 })))]) {
      assert.ok(parse(bad).error, JSON.stringify(bad).slice(0, 80));
    }
  });
  test("refuses bad names, colours, categories and charts", () => {
    const refused: Record<string, string>[] = [{ name: " " }, { name: "x".repeat(121) }, { category_id: "abc" }, { swatch: "on", colour_hex: "red" },
      { size_chart: JSON.stringify({ unit: "in", columns: ["Bust"], rows: [{ size: "M", values: [] }] }) },
      { size_chart: JSON.stringify({ unit: "km", columns: ["Bust"], rows: [] }) },
      { size_chart: JSON.stringify({ unit: "in", columns: ["Bust"], rows: [{ size: "M", values: [-1] }] }) }];
    for (const bad of refused) {
      assert.ok(parse(bad).error, JSON.stringify(bad).slice(0, 80));
    }
  });
});

describe("photos", () => {
  const sent = (content: string | Uint8Array<ArrayBuffer>) => isJpeg(new Blob([content], { type: "image/jpeg" }));
  test("a JPEG is accepted", async () => assert.equal(await sent(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])), true));
  test("anything else is refused, whatever it is labelled", async () => {
    for (const fake of ["<html><script>alert(1)</script></html>", "", new Uint8Array([0xff, 0xd8]), new Uint8Array([0x89, 0x50, 0x4e, 0x47])]) {
      assert.equal(await sent(fake), false, String(fake));
    }
  });
});
