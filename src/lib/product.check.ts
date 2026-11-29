// `npm run product:check`
import assert from "node:assert/strict";
import { parseProduct, slugify } from "./product.ts";

assert.equal(slugify("  Maroon Anarkali — Éclat! "), "maroon-anarkali-eclat");
assert.equal(slugify("कुर्ती"), "");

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

const { data } = parse();
assert.equal(data?.price, 129950);
assert.equal(data?.compare_at_price, null);
assert.equal(data?.colour_hex, undefined); // swatch not ticked
assert.equal(data?.cod_available, false);
assert.equal(data?.size_chart, null);
assert.equal(parse({ swatch: "on" }).data?.colour_hex, "#b3121d");

const refused: Record<string, string>[] = [
  { name: " " },
  { price: "0" },
  { price: "-5" },
  { price: "1e3" },
  { compare_at_price: "1000" },
  { variants: "[]" },
  { variants: "nope" },
  { variants: JSON.stringify([{ size: "M", stock: 1.5 }]) },
  { variants: JSON.stringify([{ size: "M", stock: -1 }]) },
  { variants: JSON.stringify([{ size: "M", stock: 1 }, { size: "m", stock: 1 }]) },
  { size_chart: JSON.stringify({ unit: "in", columns: ["Bust"], rows: [{ size: "M", values: [] }] }) },
];
for (const bad of refused) assert.ok(parse(bad).error, JSON.stringify(bad));

console.log("product checks passed");
