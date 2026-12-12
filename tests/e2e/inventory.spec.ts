// The Inventory page: quick changes, setting a count with a reason, filters, and the history.
import { expect, test } from "@playwright/test";
import { resetLimits, signIn, sql, stockOf } from "./helpers";

test.beforeEach(resetLimits);

const row = (page: import("@playwright/test").Page, name: string, size: string) =>
  page.locator(".inv-product", { hasText: name }).locator(".inv-row", { has: page.locator(".inv-size", { hasText: new RegExp(`^${size}$`) }) }).locator("visible=true");

test("stock can be nudged and set, is filtered, and every change shows in the history", async ({ page }) => {
  await sql("update product_variants set stock = 2 where size = 'M' and product_id = (select id from products where slug = 'indigo-a-line')");
  await signIn(page);
  await page.goto("/admin/inventory?q=Indigo");
  const m = row(page, "Indigo A-line", "M");
  await expect(m).toContainText("2 left");

  await m.getByRole("button", { name: /One more of/ }).click();
  await expect(m).toContainText("3 left");
  await m.getByRole("button", { name: /One less of/ }).click();
  await expect(m).toContainText("2 left");

  // set a count with a reason
  await m.getByLabel(/Set the stock of/).fill("10");
  await m.getByLabel("Reason").selectOption("Received stock");
  await m.getByRole("button", { name: "Set" }).click();
  await expect(m).toContainText("10 left");
  expect(await stockOf("indigo-a-line", "M")).toBe(10);

  // a bad count is refused and changes nothing
  await m.getByLabel(/Set the stock of/).fill("-3");
  await m.getByRole("button", { name: "Set" }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("below zero");
  await m.getByLabel(/Set the stock of/).fill("many");
  await m.getByRole("button", { name: "Set" }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("whole number");
  expect(await stockOf("indigo-a-line", "M")).toBe(10);

  // filters
  await sql("update product_variants set stock = 0 where size = 'M' and product_id = (select id from products where slug = 'indigo-a-line')");
  await page.goto("/admin/inventory?show=out&q=Indigo");
  await expect(row(page, "Indigo A-line", "M")).toContainText("Sold out");
  await page.goto("/admin/inventory?show=low&q=Indigo");
  await expect(page.locator(".inv-row").locator("visible=true").filter({ hasText: "Sold out" })).toHaveCount(0);

  // the history has them all, with the reason typed
  await page.goto("/admin/inventory/history");
  const history = page.locator(".history-grid").locator("visible=true");
  await expect(history.filter({ hasText: "Received stock" })).toContainText("+8");
  await expect(history.filter({ hasText: "Quick change" }).first()).toBeVisible();
});

test("signed-out visitors get no inventory", async ({ page }) => {
  for (const path of ["/admin/inventory", "/admin/inventory/history"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
});
