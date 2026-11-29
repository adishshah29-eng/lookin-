// What search engines and AI answer engines are told: only what the shop's own data says.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Category, Product } from "../../src/lib/catalogue.ts";
import {
  breadcrumbJsonLd, catalogueFacts, categoryHeading, clip, factsLine, faqJsonLd, homeDescription, jsonLd, llmsText, securityText,
  organizationJsonLd, productDescription, productJsonLd, shopQuestions, type ShopSettings,
} from "../../src/lib/seo.ts";

const SITE = "https://shop.example";
const settings: ShopSettings = {
  shop_name: "Look In", whatsapp_number: "", contact_phone: "", contact_email: "", shop_address: "", instagram_url: "",
  shipping_fee: 0, free_shipping_threshold: null, cod_enabled: true, exchange_policy: "[Placeholder] 7 days",
};
const product = (change: Partial<Product> & { stock?: Record<string, number> } = {}): Product => {
  const { stock = { S: 2, M: 0, XL: 1 }, ...rest } = change;
  return {
    id: "1", slug: "red-kurta", name: "Red kurta", description: "A red kurta with round neck. It has side slits.", fabric: "Cotton",
    care: "", fit_notes: "", category_id: "c1", colour_name: "Red", colour_hex: null, price: 99900, compare_at_price: null,
    size_chart: null, cod_available: true, product_images: [],
    product_variants: Object.entries(stock).map(([size, n], position) => ({ id: size, size, stock: n, position })),
    ...rest,
  };
};
const categories: Category[] = [{ id: "c1", name: "Anarkali", slug: "anarkali", show_on_home: true }, { id: "c2", name: "Festive", slug: "festive", show_on_home: false }];
const two = [product(), product({ id: "2", slug: "blue-kurta", name: "Blue kurta", fabric: "Silk blend", price: 249900, cod_available: false, stock: { L: 3 } })];

describe("wording", () => {
  test("category headings say kurtis once", () => {
    assert.equal(categoryHeading("Anarkali"), "Anarkali kurtis");
    assert.equal(categoryHeading("Kurti Sets"), "Kurti Sets");
    assert.equal(categoryHeading("Short Kurtas"), "Short Kurtas");
  });
  test("long text is cut at a word, within the limit", () => {
    assert.equal(clip("short", 160), "short");
    const cut = clip("word ".repeat(60), 40);
    assert.ok(cut.length <= 40, cut);
    assert.match(cut, /word…$/);
  });
  test("facts count only sizes in stock", () => {
    assert.deepEqual(catalogueFacts(two), { count: 2, sizes: ["S", "L", "XL"], fabrics: ["cotton", "silk blend"], from: 99900, to: 249900 });
    assert.equal(factsLine(two), "2 kurtis in cotton and silk blend, ₹999 to ₹2,499, sizes S to XL.");
    assert.equal(factsLine([product({ stock: { M: 1 } })]), "1 kurti in cotton, ₹999, size M.");
    assert.equal(factsLine([]), "");
  });
  test("a product's description carries fabric, price and sizes, within 160 letters", () => {
    assert.equal(productDescription(product()), "A red kurta with round neck. Cotton, ₹999, sizes S, XL.");
    assert.match(productDescription(product({ stock: { S: 0 } })), /Sold out\.$/);
    const long = productDescription(product({ description: "very ".repeat(80) }));
    assert.ok(long.length <= 160 && /₹999/.test(long), long);
    assert.equal(productDescription(product({ description: "", fabric: "" })), "Red kurta in red. ₹999, sizes S, XL.");
  });
  test("the home description is built from the shop, and generic when it is empty", () => {
    const d = homeDescription("Look In", two);
    assert.ok(d.length <= 160, d);
    assert.match(d, /Look In/);
    assert.match(d, /₹999/);
    assert.equal(homeDescription("Look In", []), "Kurtis for every day and every celebration.");
  });
});

describe("questions and answers", () => {
  test("only answers what the shop has actually set", () => {
    const text = JSON.stringify(shopQuestions(settings, two, false));
    assert.doesNotMatch(text, /Placeholder|Shipping|track/i);
    assert.match(text, /S to XL/);
    assert.match(text, /cotton and silk blend/);
    assert.match(text, /cash on delivery/i);
  });
  test("adds shipping, exchange and tracking once they are real", () => {
    const text = JSON.stringify(shopQuestions({ ...settings, shipping_fee: 8000, free_shipping_threshold: 500000, exchange_policy: "Exchange within 7 days." }, two, true));
    assert.match(text, /₹80 per order.*₹5,000/);
    assert.match(text, /Exchange within 7 days/);
    assert.match(text, /order number and mobile number/);
  });
  test("an empty shop asks nothing about stock", () => {
    assert.doesNotMatch(JSON.stringify(shopQuestions({ ...settings, cod_enabled: false }, [], false)), /sizes|fabric|cost|delivery/i);
  });
  test("structured form matches the visible one", () => {
    const data = faqJsonLd([["Q?", "A."]]);
    assert.equal(data.mainEntity[0].acceptedAnswer.text, "A.");
  });
});

describe("structured data", () => {
  test("the shop says nothing it hasn't been told", () => {
    const bare = organizationJsonLd(settings, SITE);
    assert.equal(bare["@type"], "OnlineStore");
    for (const key of ["address", "telephone", "email", "sameAs", "contactPoint"]) assert.equal(key in bare, false, key);
    const full = organizationJsonLd({ ...settings, shop_address: "1 Road, Surat", contact_phone: "9876543210", contact_email: "a@b.co", instagram_url: "https://instagram.com/x", whatsapp_number: "9876543210" }, SITE);
    assert.equal(full["@type"], "ClothingStore");
    assert.deepEqual(full.sameAs, ["https://instagram.com/x"]);
    assert.equal(full.contactPoint?.url, "https://wa.me/919876543210");
  });
  test("a product carries price, stock, fabric and sizes", () => {
    const d = productJsonLd({ product: product(), settings, category: "Anarkali", images: [], siteUrl: SITE });
    assert.equal(d.offers.price, "999.00");
    assert.equal(d.offers.availability, "https://schema.org/InStock");
    assert.equal(d.material, "Cotton");
    assert.deepEqual(d.size, ["S", "XL"]);
    assert.equal(d.url, "https://shop.example/product/red-kurta");
    assert.equal("shippingDetails" in d.offers, false);
    assert.equal("image" in JSON.parse(jsonLd(d)), false);
  });
  test("shipping is stated only when a fee is set, and free above the threshold", () => {
    const rate = (price: number) => productJsonLd({ product: product({ price }), settings: { ...settings, shipping_fee: 8000, free_shipping_threshold: 100000 }, images: [], siteUrl: SITE }).offers.shippingDetails?.shippingRate.value;
    assert.equal(rate(99900), "80.00");
    assert.equal(rate(100000), "0.00");
  });
  test("breadcrumbs are numbered with full addresses", () => {
    const d = breadcrumbJsonLd([["Home", "/"], ["Anarkali kurtis", "/category/anarkali"]], SITE);
    assert.deepEqual(d.itemListElement.map((i) => [i.position, i.item]), [[1, "https://shop.example/"], [2, "https://shop.example/category/anarkali"]]);
  });
  test("product text can never close the script tag", () => assert.doesNotMatch(jsonLd({ name: "</script><b>" }), /</));
});

describe("llms.txt", () => {
  const text = llmsText({ settings, categories, products: two, siteUrl: SITE, ordering: true, online: false });
  test("lists the shop, categories with stock and every kurti with its price", () => {
    assert.match(text, /^# Look In\n/);
    assert.match(text, /\[Anarkali kurtis\]\(https:\/\/shop\.example\/category\/anarkali\)/);
    assert.doesNotMatch(text, /category\/festive/);
    assert.match(text, /\[Red kurta\]\(https:\/\/shop\.example\/product\/red-kurta\): Red, cotton, ₹999, sizes in stock: S, XL, cash on delivery/);
  });
  test("leaves out placeholders and anything not offered", () => assert.doesNotMatch(text, /Placeholder|Online payment|WhatsApp|undefined|null/));
  test("lists published guides", () => {
    const withGuides = llmsText({ settings, categories, products: two, posts: [{ slug: "wash-it", title: "Washing a kurti" }], siteUrl: SITE, ordering: true, online: false });
    assert.match(withGuides, /## Guides\n\n- \[Washing a kurti\]\(https:\/\/shop\.example\/blog\/wash-it\)/);
    assert.doesNotMatch(text, /## Guides/);
  });
  test("stays under 10KB in a big shop, and says where the rest are", () => {
    const many = Array.from({ length: 200 }, (_, i) => product({ id: `${i}`, slug: `a-rather-long-kurta-web-address-${i}`, name: `A rather long kurta name number ${i}` }));
    const big = llmsText({ settings, categories, products: many, siteUrl: SITE, ordering: true, online: true });
    assert.ok(Buffer.byteLength(big) < 10_000, String(Buffer.byteLength(big)));
    assert.match(big, /newest 30 of 200 kurtis.*\/shop\)/);
    assert.match(big, /number 0\]/);
  });
  test("product text cannot add lines of its own", () => {
    const sneaky = llmsText({ settings, categories, products: [product({ name: "Kurta\n# Injected" })], siteUrl: SITE, ordering: false, online: false });
    assert.doesNotMatch(sneaky, /^# Injected/m);
  });
});

describe("security.txt", () => {
  const expires = new Date("2027-05-01T00:00:00Z");
  test("names the shop's email and contact page, and when it runs out", () => {
    assert.equal(securityText({ email: "help@example.test", siteUrl: SITE, expires }), [
      "Contact: mailto:help@example.test",
      `Contact: ${SITE}/contact`,
      "Expires: 2027-05-01T00:00:00.000Z",
      "Preferred-Languages: en",
      `Canonical: ${SITE}/.well-known/security.txt`,
      "",
    ].join("\n"));
  });
  test("still has a contact when no email is filled in", () => {
    const text = securityText({ email: "", siteUrl: SITE, expires });
    assert.ok(text.startsWith(`Contact: ${SITE}/contact\n`));
    assert.ok(!text.includes("mailto:"));
  });
});
