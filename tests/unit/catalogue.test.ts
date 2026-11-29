// What the shop pages work out from the products: filters, links and settings text.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { facets, filterProducts, published, shopHref, soldOut, whatsappLink, type Category, type Product } from "../../src/lib/catalogue.ts";

const product = (id: string, price: number, colour: string, category: string | null, stock: Record<string, number>): Product => ({
  id, slug: id, name: id, description: "", fabric: "", care: "", fit_notes: "", category_id: category,
  colour_name: colour, colour_hex: null, price, compare_at_price: null, size_chart: null, cod_available: false,
  product_images: [], product_variants: Object.entries(stock).map(([size, n], position) => ({ id: `${id}-${size}`, size, stock: n, position })),
});
const categories: Category[] = [{ id: "c1", name: "Anarkali", slug: "anarkali", show_on_home: true }];
const list = [
  product("gone", 100, "Red", "c1", { M: 0 }),
  product("dear", 900, "red ", null, { M: 1, "3XL": 0 }),
  product("cheap", 500, "Blue", "c1", { XS: 2, M: 0, "42": 1 }),
];
const ids = (f: Parameters<typeof filterProducts>[2]) => filterProducts(list, categories, f).map((p) => p.id);

describe("filters", () => {
  test("newest first, sold out last, and the given list is left alone", () => {
    assert.deepEqual(ids({}), ["dear", "cheap", "gone"]);
    assert.deepEqual(list.map((p) => p.id), ["gone", "dear", "cheap"]);
  });
  test("sort by price, sold out still last", () => {
    assert.deepEqual(ids({ sort: "low" }), ["cheap", "dear", "gone"]);
    assert.deepEqual(ids({ sort: "high" }), ["dear", "cheap", "gone"]);
    assert.deepEqual(ids({ sort: "junk" }), ["dear", "cheap", "gone"]);
  });
  test("category, size and colour", () => {
    assert.deepEqual(ids({ category: "anarkali" }), ["cheap", "gone"]);
    assert.deepEqual(ids({ category: "nope" }), []);
    assert.deepEqual(ids({ size: "m" }), ["dear"]); // only sizes in stock count
    assert.deepEqual(ids({ colour: "Red" }), ["dear", "gone"]);
    assert.deepEqual(ids({ category: "anarkali", colour: "blue", size: "xs" }), ["cheap"]);
  });
  test("sizes in the usual order, colours once each", () => {
    assert.deepEqual(facets(list).sizes, ["XS", "M", "3XL", "42"]);
    assert.deepEqual(facets(list).colours.map((c) => c.name), ["Blue", "Red"]);
    assert.deepEqual(facets([]), { sizes: [], colours: [] });
  });
  test("a product with no sizes counts as sold out", () => assert.equal(soldOut({ product_variants: [] }), true));
});

describe("links and text", () => {
  test("shop addresses leave out empty and default choices", () => {
    assert.equal(shopHref({}), "/shop");
    assert.equal(shopHref({ sort: "new", size: "" }), "/shop");
    assert.equal(shopHref({ category: "a-line", colour: "Bottle green" }), "/shop?category=a-line&colour=Bottle+green");
    assert.equal(shopHref({ colour: "a&b=c#d" }), "/shop?colour=a%26b%3Dc%23d");
  });
  test("WhatsApp links need a number; ten digits are Indian", () => {
    assert.equal(whatsappLink(""), null);
    assert.equal(whatsappLink("no digits"), null);
    assert.equal(whatsappLink("98765 43210"), "https://wa.me/919876543210");
    assert.equal(whatsappLink("+91 98765 43210", "Hi & bye"), "https://wa.me/919876543210?text=Hi%20%26%20bye");
  });
  test("a number written with a leading 0 still makes a working link", () => {
    assert.equal(whatsappLink("098765 43210"), "https://wa.me/919876543210");
  });
  test("placeholder settings text is never published", () => {
    assert.equal(published(" [placeholder] Exchange in 7 days"), "");
    assert.equal(published("Exchange in 7 days. "), "Exchange in 7 days.");
    assert.equal(published(""), "");
  });
});
