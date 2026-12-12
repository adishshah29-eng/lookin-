// The Customers section: built from orders, groups, notes and tags, search and export.
import { expect, test } from "@playwright/test";
import { codOrder, newPhone, resetLimits, signIn, visitor } from "./helpers";

test.beforeEach(resetLimits);

test("customers come from orders, can be grouped, noted, tagged, searched and exported", async ({ browser, page }) => {
  const repeat = newPhone(), single = newPhone();
  for (const phone of [repeat, repeat, single]) {
    const { page: shop, context } = await visitor(browser);
    await codOrder(shop, phone);
    await context.close();
  }

  await signIn(page);
  await page.goto("/admin/customers");
  await expect(page.locator(".index-row", { hasText: repeat }).locator("visible=true")).toContainText("2 orders");
  await expect(page.locator(".index-row", { hasText: single }).locator("visible=true")).toContainText("1 order");

  // groups
  await page.getByRole("link", { name: "Repeat: 2 or more orders" }).click();
  await expect(page.locator(".index-row", { hasText: repeat }).locator("visible=true")).toBeVisible();
  await expect(page.locator(".index-row", { hasText: single })).toHaveCount(0);
  await page.getByRole("link", { name: "One order" }).click();
  await expect(page.locator(".index-row", { hasText: single }).locator("visible=true")).toBeVisible();
  await expect(page.locator(".index-row", { hasText: repeat })).toHaveCount(0);

  // notes and tags stay with the number, and the tag finds the customer
  await page.goto(`/admin/customers/${repeat}`);
  await expect(page.locator(".metrics").locator("visible=true")).toContainText("2");
  await expect(page.locator(".index-row").locator("visible=true")).toHaveCount(2);
  await page.getByLabel(/Notes about this customer/).fill("prefers cotton");
  await page.getByLabel("Tags, separated by commas").fill("vip, gift");
  await page.getByRole("button", { name: "Save" }).click();
  // the save is a request in the background: look again until it has landed
  await expect(async () => {
    await page.reload();
    await expect(page.getByLabel(/Notes about this customer/)).toHaveValue("prefers cotton", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await page.goto("/admin/customers?q=%23vip");
  await expect(page.locator(".index-row", { hasText: repeat }).locator("visible=true")).toBeVisible();
  await expect(page.locator(".index-row", { hasText: single })).toHaveCount(0);

  // search by number, then the export
  await page.goto(`/admin/customers?q=${single}`);
  await expect(page.locator(".index-row", { hasText: single }).locator("visible=true")).toBeVisible();
  const file = await page.request.get("/admin/customers/export");
  expect(file.headers()["content-type"]).toContain("text/csv");
  const text = await file.text();
  expect(text).toContain(repeat);
  expect(text).toContain("vip; gift");
});

test("signed-out visitors get no customers", async ({ page }) => {
  for (const path of ["/admin/customers", "/admin/customers/9876543210", "/admin/customers/export"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
});

test("a number that is not a customer is not found", async ({ page }) => {
  await signIn(page);
  for (const path of ["/admin/customers/1234", "/admin/customers/9000000000"]) {
    await page.goto(path);
    await expect(page.getByText("This page could not be found")).toBeVisible();
  }
});
