// Product tools: search and filters, bulk show/hide, duplicate, and the spreadsheet export.
import { expect, test } from "@playwright/test";
import { resetLimits, signIn, sql } from "./helpers";

test.beforeEach(resetLimits);

const row = (page: import("@playwright/test").Page, name: string) => page.locator(".index-row", { hasText: name }).locator("visible=true");

test("products can be searched, filtered, shown or hidden together, duplicated and exported", async ({ page }) => {
  await signIn(page);

  // search and filter
  await page.goto("/admin/products?q=Indigo");
  await expect(row(page, "Indigo A-line")).toBeVisible();
  await expect(page.locator(".index-row", { hasText: "Maroon" })).toHaveCount(0);
  await page.goto("/admin/products?show=draft");
  await expect(page.locator(".index-row", { hasText: "Indigo A-line" })).toHaveCount(0);

  // hide, then show again, with the tick box and the bulk bar
  await page.goto("/admin/products?q=Indigo");
  await page.getByLabel(/^Select Indigo A-line/).check();
  await page.getByRole("button", { name: "Hide from shop" }).click();
  await expect(async () => {
    expect((await sql<{ is_active: boolean }>("select is_active from products where slug = 'indigo-a-line'"))[0].is_active).toBe(false);
  }).toPass({ timeout: 10_000 });
  await page.goto("/admin/products?q=Indigo");
  await page.getByLabel(/^Select Indigo A-line/).check();
  await page.getByRole("button", { name: "Show in shop" }).click();
  await expect(async () => {
    expect((await sql<{ is_active: boolean }>("select is_active from products where slug = 'indigo-a-line'"))[0].is_active).toBe(true);
  }).toPass({ timeout: 10_000 });

  // duplicate: a hidden draft with the same sizes and no stock
  await page.goto("/admin/products?q=Indigo");
  await row(page, "Indigo A-line").locator("a.cover").click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { name: "Indigo A-line kurta (copy)" })).toBeVisible();
  await expect(page.getByText("Copied as a hidden draft")).toBeVisible();
  const copy = (await sql<{ is_active: boolean; n: number; stock: number }>(
    "select p.is_active, count(v.id)::int n, coalesce(sum(v.stock), 0)::int stock from products p left join product_variants v on v.product_id = p.id where p.name like 'Indigo A-line kurta (copy)' group by p.id"))[0];
  expect(copy.is_active).toBe(false);
  expect(copy.n).toBeGreaterThan(0);
  expect(copy.stock).toBe(0);

  // the export
  const file = await page.request.get("/admin/products/export");
  expect(file.headers()["content-type"]).toContain("text/csv");
  const text = await file.text();
  expect(text).toContain("Indigo A-line kurta");
  expect(text).toContain("Stock by size");
});

test("signed-out visitors cannot export products", async ({ page }) => {
  await page.goto("/admin/products/export");
  await expect(page).toHaveURL(/\/admin\/login/);
});
