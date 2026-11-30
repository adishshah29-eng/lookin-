// The owner chooses how the homepage looks, from its own page in the admin.
import { expect, test, type Page } from "@playwright/test";
import { resetLimits, signIn, sql, visitor } from "./helpers";

const IDS = ["classic", "blockprint", "studio", "haveli", "midnight", "bazaar"];
const NAMES: Record<string, string> = { classic: "Classic", blockprint: "Block print", studio: "Studio", haveli: "Haveli", midnight: "Midnight", bazaar: "Bazaar" };
const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const main = (page: Page) => page.locator("main[data-layout]").locator("visible=true");
const card = (page: Page, id: string) => page.getByRole("article", { name: NAMES[id] }).locator("visible=true");

/** Picks a layout in the admin, which also makes the shop's pages be rebuilt. */
async function choose(page: Page, id: string) {
  await page.goto("/admin/design");
  const button = card(page, id).getByRole("button", { name: "Use this layout" });
  if (await button.count()) {
    page.once("dialog", (d) => d.accept());
    await button.click();
  }
  await expect(card(page, id).getByText("Live", { exact: true })).toBeVisible();
}

test.beforeEach(resetLimits);
test.afterAll(() => sql("update settings set home_layout = 'classic'"));

test("signed-out visitors cannot reach the design page", async ({ page }) => {
  await page.goto("/admin/design");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("the chosen layout becomes the shop's homepage, with everything a visitor needs", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Design" }).click();
  await expect(page.getByRole("heading", { name: "Homepage design" })).toBeVisible();
  for (const id of [...IDS.slice(1), "classic"]) {
    await choose(page, id);
    expect(await sql("select home_layout from settings")).toEqual([{ home_layout: id }]);
    await expect(page.getByText("Live", { exact: true }).locator("visible=true")).toHaveCount(1);

    const shopper = await visitor(browser);
    const errors: string[] = [];
    shopper.page.on("pageerror", (e) => errors.push(e.message));
    await shopper.page.goto("/");
    const home = main(shopper.page);
    await expect(home, id).toHaveAttribute("data-layout", id);
    await expect(shopper.page.locator("h1").locator("visible=true"), id).toHaveCount(1);
    // the menu's links must land somewhere in every layout
    for (const section of ["new", "categories", "fabric", "questions"]) await expect(home.locator(`#${section}`), `${id} #${section}`).toHaveCount(1);
    await expect(home.locator("script[type='application/ld+json']"), id).toHaveCount(1);
    await expect(home.locator("a[href='/product/indigo-a-line']").first(), id).toBeAttached();
    await expect(home.locator("a[href='/category/anarkali']").first(), id).toBeAttached();
    const here = await ground(shopper.page);
    await home.getByRole("link", { name: "View all kurtis" }).click();
    await expect(shopper.page, id).toHaveURL(/\/shop/);
    // a design colours the homepage only: the next page is back to the shop's own colours
    await expect.poll(() => ground(shopper.page), id).toBe("rgb(255, 242, 229)");
    if (id !== "classic") expect(here, id).not.toBe("rgb(255, 242, 229)");
    expect(errors, id).toEqual([]);
    await shopper.context.close();
  }
});

test("a preview shows a layout without changing the shop, and is kept out of search", async ({ page, request }) => {
  await signIn(page);
  await page.goto("/admin/design");
  const opened = page.waitForEvent("popup");
  await card(page, "studio").getByRole("link", { name: "Preview" }).click();
  const preview = await opened;
  await expect(main(preview)).toHaveAttribute("data-layout", "studio");
  await expect(preview.getByText("Preview: Studio")).toBeVisible();
  await expect(preview.locator("meta[name=robots]").first()).toHaveAttribute("content", /noindex/);
  expect(await sql("select home_layout from settings")).toEqual([{ home_layout: "classic" }]);
  await page.goto("/");
  await expect(main(page)).toHaveAttribute("data-layout", "classic");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /preview");
  await page.goto("/preview/nothing-like-it");
  await expect(page.getByRole("heading", { name: "There’s no such layout" })).toBeVisible();
});

test("a layout name the shop doesn't know shows the original", async ({ page }) => {
  await signIn(page);
  await choose(page, "studio");
  await sql("update settings set home_layout = 'from-a-newer-version'");
  // saving anything rebuilds the pages
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/");
  await expect(main(page)).toHaveAttribute("data-layout", "classic");
});

test("every layout copes with a shop that has nothing to show", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const shown = await sql<{ id: string }>("select id from products where is_active");
  await signIn(page);
  try {
    await sql("update products set is_active = false");
    for (const id of IDS) {
      await choose(page, id);
      const shopper = await visitor(browser);
      const errors: string[] = [];
      shopper.page.on("pageerror", (e) => errors.push(e.message));
      await shopper.page.goto("/");
      await expect(main(shopper.page), id).toHaveAttribute("data-layout", id);
      await expect(shopper.page.getByRole("heading", { name: "New styles are coming soon" }).locator("visible=true"), id).toBeVisible();
      await expect(shopper.page.locator("h1").locator("visible=true"), id).toHaveCount(1);
      expect(errors, id).toEqual([]);
      await shopper.context.close();
    }
  } finally {
    await sql(`update products set is_active = true where id in (${shown.map((p) => `'${p.id}'`).join(",")})`);
    // rebuild the pages with the kurtis back, for the tests that follow
    await choose(page, "studio");
    await choose(page, "classic");
  }
});
