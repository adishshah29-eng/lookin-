// A visitor's way through the shop, at computer and phone width: pages load, fit the screen and raise no errors.
import { expect, test, type Page } from "@playwright/test";
import { codOrder, resetLimits, visitor } from "./helpers";

test.beforeEach(resetLimits);

/** Errors the page itself raises. The stand-in's photos and Vercel's analytics script don't exist locally. */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const from = m.location().url;
    if (!/_next\/image|_vercel\/|google\.com\/maps/.test(from) && !/_vercel|frame-ancestors/.test(m.text())) errors.push(`${m.text()} ${from}`);
  });
  return errors;
}
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const PAGES = ["/", "/shop", "/shop?category=anarkali", "/category/anarkali", "/category/festive", "/blog", "/blog/cotton-kurti-shrinking", "/product/maroon-anarkali","/cart", "/checkout", "/track", "/order/LI-9999",
  "/size-guide", "/about", "/contact", "/policies/terms", "/policies/privacy", "/policies/refund-exchange", "/policies/shipping", "/admin/login",
  "/preview/classic", "/preview/blockprint", "/preview/studio", "/preview/haveli", "/preview/midnight", "/preview/bazaar"];

for (const path of PAGES) {
  test(`${path} loads, fits the screen and has one heading`, async ({ browser, viewport, isMobile }) => {
    const context = await browser.newContext({ viewport, isMobile });
    const page = await context.newPage();
    const errors = watch(page);
    const response = await page.goto(path);
    expect(response!.status()).toBeLessThan(400);
    await expect(page.locator("h1").locator("visible=true")).toHaveCount(1);
    expect(await fits(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("browse, filter, buy and track", async ({ browser }) => {
  const { page } = await visitor(browser);
  const errors = watch(page);
  await page.goto("/");
  await page.getByRole("link", { name: "View all kurtis" }).click();
  await expect(page).toHaveURL(/\/shop/);
  await page.locator(".filter-cats").getByRole("link", { name: "A-line" }).click();
  await expect(page.locator(".cards article").locator("visible=true")).toHaveCount(1);
  await page.locator(".cards article").locator("visible=true").first().click();
  await expect(page).toHaveURL(/\/product\/indigo-a-line/);
  const { number } = await codOrder(page);
  await expect(page.getByText(number, { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("search engine files and a missing kurti", async ({ request, page }) => {
  expect((await request.get("/robots.txt")).status()).toBe(200);
  const map = await (await request.get("/sitemap.xml")).text();
  expect(map).toContain("/product/maroon-anarkali");
  expect(map).not.toContain("hidden-one");
  await page.goto("/product/hidden-one");
  await expect(page.getByRole("heading", { name: "This kurti isn’t available" })).toBeVisible();
  expect((await request.get("/api/keepalive")).status()).toBe(200);
});

test("the keyboard reaches the content and the filters close with Escape", async ({ page }) => {
  await page.goto("/shop");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  const colour = page.locator(".menu summary", { hasText: "Colour" }).locator("visible=true");
  await colour.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("details.menu[open]").locator("visible=true")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("details.menu[open]").locator("visible=true")).toHaveCount(0);
  await expect(colour).toBeFocused();
});
