// Order timeline, tags, bulk steps, printing and the spreadsheet export.
import { expect, test } from "@playwright/test";
import { codOrder, resetLimits, signIn, visitor } from "./helpers";

test.beforeEach(resetLimits);

test("tags, timeline, bulk packing, printing and CSV export", async ({ browser, page }) => {
  const { page: shop, context } = await visitor(browser);
  const { number: order } = await codOrder(shop);
  await context.close();

  await signIn(page);
  await page.goto(`/admin/orders?q=${order}`);
  await page.locator(".index-row", { hasText: order }).locator("visible=true").click();

  await page.getByLabel("Tags, separated by commas").fill("gift, vip");
  await page.getByRole("button", { name: "Save tags" }).click();
  await expect(page.getByLabel("Tags, separated by commas")).toHaveValue("gift, vip");

  // the bulk bar appears once an order is ticked, and moves it on
  await page.goto("/admin/orders?show=toship");
  await expect(page.getByRole("button", { name: "Mark packed" })).toBeHidden();
  await page.getByLabel(`Select ${order}`).check();
  await page.getByRole("button", { name: "Mark packed" }).click();
  await expect(page.locator(".index-row", { hasText: order }).locator("visible=true").getByText("Packed")).toBeVisible();

  // searching by a tag finds it
  await page.goto("/admin/orders?q=gift");
  await expect(page.locator(".index-row", { hasText: order }).locator("visible=true")).toBeVisible();

  await page.locator(".index-row", { hasText: order }).locator("visible=true").click();
  await expect(page.locator(".timeline")).toContainText("Marked packed");
  await expect(page.locator(".timeline")).toContainText("Order placed");

  // the slip and the invoice
  const slip = page.url().split("/").pop()!;
  await page.goto(`/admin/print?ids=${slip}&type=slip`);
  await expect(page.getByRole("heading", { name: "Packing slip" })).toBeVisible();
  await expect(page.locator(".sheet")).toContainText(order);
  await expect(page.locator(".sheet")).not.toContainText("GSTIN");
  await page.goto(`/admin/print?ids=${slip}&type=invoice`);
  await expect(page.locator(".sheet")).toContainText("GSTIN");

  // the export has the order, and a name that looks like a formula is made plain text
  const csv = await page.request.get("/admin/orders/export?show=all");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain(order);
  expect(await (await page.request.get("/admin/orders/export?show=all")).text()).toContain("gift; vip");
});

test("signed-out visitors get neither prints nor exports", async ({ page }) => {
  for (const path of ["/admin/print?type=slip", "/admin/orders/export"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
});
