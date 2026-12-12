// An order typed in by hand, taken through delivery, then a return on it.
import { expect, test } from "@playwright/test";
import { resetLimits, signIn, sql, stockOf } from "./helpers";

test.beforeEach(resetLimits);

test("an order typed in by hand, then a return on it", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/orders/new");
  const before = await stockOf("indigo-a-line", "M");

  await page.getByLabel("Name", { exact: true }).fill("Meena Shah");
  await page.getByLabel("Mobile number").fill("9812345678");
  await page.getByLabel("Address", { exact: true }).fill("5 Lake View Road");
  await page.getByLabel("City").fill("Surat");
  await page.getByLabel("State").selectOption("Gujarat");
  await page.getByLabel("Pincode").fill("395001");

  // a form with no kurti is refused
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("Add at least one kurti");

  const option = page.locator('select[name="variant_0"] optgroup[label*="Indigo A-line"]').locator("option", { hasText: /^M \(/ });
  await page.locator('select[name="variant_0"]').selectOption((await option.getAttribute("value"))!);
  await page.getByLabel("Quantity 1").fill("1");
  await page.getByLabel("How it is paid").selectOption("paid");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: /^LI-/ })).toBeVisible();
  await expect(page.locator(".timeline")).toContainText("Placed by hand");
  expect(await stockOf("indigo-a-line", "M")).toBe(before - 1);

  // it goes through the steps, and once delivered a return can be recorded
  await page.getByRole("button", { name: "Mark packed" }).click();
  // the courier form opens by itself once the order is packed
  await expect(page.getByLabel("Courier")).toBeVisible();
  await page.getByLabel("Courier").fill("India Post");
  await page.getByLabel("Tracking number").fill("EE123");
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await page.getByRole("button", { name: "Mark delivered" }).click();
  await page.getByText("Record a return or exchange").click();
  await page.getByLabel(/came back/).fill("1");
  await page.getByLabel("Reason").fill("too small");
  await page.getByLabel("Refund to give back (₹)").fill("99999");
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("more than what is left");
  await page.getByLabel("Refund to give back (₹)").fill("500");
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await expect(page.locator(".timeline")).toContainText("Return recorded: 1 piece, back in stock");
  expect(await stockOf("indigo-a-line", "M")).toBe(before);
  await expect(page.getByText("1 returned")).toBeVisible();
});

test("an order for more than is in stock is refused and takes nothing", async ({ page }) => {
  await signIn(page);
  await sql("update product_variants set stock = 2 where size = 'M' and product_id = (select id from products where slug = 'indigo-a-line')");
  await page.goto("/admin/orders/new");
  const before = await stockOf("indigo-a-line", "M");
  await page.getByLabel("Name", { exact: true }).fill("Meena Shah");
  await page.getByLabel("Mobile number").fill("9812345678");
  await page.getByLabel("Address", { exact: true }).fill("5 Lake View Road");
  await page.getByLabel("City").fill("Surat");
  await page.getByLabel("State").selectOption("Gujarat");
  await page.getByLabel("Pincode").fill("395001");
  const option = page.locator('select[name="variant_0"] optgroup[label*="Indigo A-line"]').locator("option", { hasText: /^M \(/ });
  await page.locator('select[name="variant_0"]').selectOption((await option.getAttribute("value"))!);
  await page.getByLabel("Quantity 1").fill(String(before + 1));
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.locator("p.error[role=alert]")).toContainText("Not enough stock");
  expect(await stockOf("indigo-a-line", "M")).toBe(before);
});
