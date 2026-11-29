// What a search engine or an AI crawler receives: the raw page, without running any script.
import { expect, test, type APIRequestContext } from "@playwright/test";

const BOT = { "user-agent": "GPTBot/1.2 (+https://openai.com/gptbot)" };

async function raw(request: APIRequestContext, path: string, status = 200) {
  const response = await request.get(path, { headers: BOT });
  expect(response.status(), path).toBe(status);
  const html = await response.text();
  const head = html.slice(0, html.indexOf("</head>"));
  const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  return { html, head, data, types: data.map((d) => d["@type"]) };
}
const canonical = (head: string) => head.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "";
const description = (head: string) => head.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";

const PAGES = ["/", "/shop", "/category/anarkali", "/product/maroon-anarkali", "/size-guide", "/about", "/contact",
  "/policies/terms", "/policies/privacy", "/policies/refund-exchange", "/policies/shipping"];

test("every public page has its own title, description and address in the head", async ({ request, baseURL }) => {
  const titles = new Set<string>(), descriptions = new Set<string>();
  for (const path of PAGES) {
    const { head, html } = await raw(request, path);
    expect(canonical(head), path).toBe(new URL(path, baseURL).href.replace(/\/$/, ""));
    const title = head.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    expect(title.length, `${path} title`).toBeGreaterThan(8);
    expect(description(head).length, `${path} description`).toBeGreaterThan(20);
    expect(description(head).length, `${path} description`).toBeLessThanOrEqual(165);
    expect(html, path).toContain('<html lang="en-IN"');
    titles.add(title);
    descriptions.add(description(head));
  }
  expect(titles.size).toBe(PAGES.length);
  expect(descriptions.size).toBe(PAGES.length);
});

test("filtered shop views all point at the shop page", async ({ request, baseURL }) => {
  for (const path of ["/shop?size=M", "/shop?category=anarkali&sort=low", "/shop?colour=Red"]) {
    expect(canonical((await raw(request, path)).head)).toBe(`${baseURL}/shop`);
  }
});

test("the home page describes the shop and answers questions", async ({ request }) => {
  const { head, data, types, html } = await raw(request, "/");
  expect(head).toMatch(/<title>Look In: Kurtis/);
  expect(types).toEqual(expect.arrayContaining(["OnlineStore", "WebSite", "FAQPage"]));
  const faq = data.find((d) => d["@type"] === "FAQPage");
  expect(faq.mainEntity.length).toBeGreaterThanOrEqual(6);
  for (const q of faq.mainEntity) expect(html, q.name).toContain(q.name);
  expect(JSON.stringify(data)).not.toContain("Placeholder");
});

test("a product page arrives complete, with its details in structured form", async ({ request }) => {
  const { data, types, html } = await raw(request, "/product/maroon-anarkali");
  // what a reader without scripts sees: the finished page, nothing waiting to be swapped in
  const visible = html.replace(/<script\b[\s\S]*?<\/script>/g, "");
  expect(visible).toContain("<h1>Maroon festive anarkali</h1>");
  expect(visible).not.toContain("Loading the kurti");
  expect(visible).not.toContain('<div hidden id="S:');
  expect(types).toEqual(expect.arrayContaining(["Product", "BreadcrumbList"]));
  const product = data.find((d) => d["@type"] === "Product");
  expect(product.offers).toMatchObject({ price: "2199.00", priceCurrency: "INR", availability: "https://schema.org/InStock" });
  expect(product.material).toBe("Cotton");
  expect(product.size).toEqual(["S", "M", "XL"]);
  expect(product.offers.shippingDetails.shippingRate.value).toBe("80.00");
});

test("a category page has its own heading, facts and list", async ({ request }) => {
  const { html, types, data } = await raw(request, "/category/anarkali");
  expect(html).toMatch(/<h1[^>]*>Anarkali kurtis<\/h1>/);
  expect(html).toMatch(/2 kurtis in cotton, ₹1,899 to ₹2,199/);
  expect(types).toEqual(expect.arrayContaining(["ItemList", "BreadcrumbList"]));
  expect(data.find((d) => d["@type"] === "ItemList").itemListElement).toHaveLength(2);
});

test("shop visitors reach category pages from the home page and footer", async ({ page }) => {
  await page.goto("/");
  await page.locator("#categories").getByRole("link", { name: "Anarkali" }).click();
  await expect(page).toHaveURL(/\/category\/anarkali$/);
  await expect(page.locator("h1").locator("visible=true")).toHaveText("Anarkali kurtis");
  await page.getByRole("link", { name: "Filter by size and colour" }).click();
  await expect(page).toHaveURL(/\/shop\?category=anarkali/);
});

test("categories that don't exist, or hold nothing, are kept out of search", async ({ request }) => {
  const missing = await request.get("/category/not-a-category", { headers: BOT });
  expect(await missing.text()).toContain('content="noindex"');
  const empty = await raw(request, "/category/festive");
  expect(empty.head).toContain('content="noindex');
});

test("the sitemap lists pages, categories and kurtis with their photos' page and date", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  expect(map).toContain("/category/anarkali</loc>");
  expect(map).not.toContain("/category/festive");
  expect(map).not.toContain("?category=");
  expect(map).not.toContain("hidden-one");
  expect(map).toMatch(/\/product\/maroon-anarkali<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}/);
});

test("AI assistants get a plain summary of the shop at /llms.txt", async ({ request, baseURL }) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const text = await response.text();
  expect(text).toContain("# Look In");
  expect(text).toContain(`${baseURL}/product/maroon-anarkali`);
  expect(text).toContain("₹2,199");
  expect(text).toContain("Shipping is ₹80 per order");
  expect(text).not.toContain("hidden-one");
  expect(text).not.toContain("Placeholder");
});

test("robots.txt lets crawlers in and keeps them out of private pages", async ({ request, baseURL }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Allow: /");
  for (const path of ["/admin", "/checkout", "/order", "/api/"]) expect(robots).toContain(`Disallow: ${path}`);
  expect(robots).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
});
