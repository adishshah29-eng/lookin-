// Reports, shipping by state with GST on invoices, and the staff page.
import { expect, test } from "@playwright/test";
import { addToCart, codOrder, fillCheckout, newPhone, resetLimits, signIn, visitor } from "./helpers";

test.beforeEach(resetLimits);

test("reports show sales, can be limited by date, and download as CSV", async ({ page }) => {
  const shopper = await visitor(page.context().browser()!);
  const { number } = await codOrder(shopper.page);
  await signIn(page);
  await page.goto("/admin/reports");
  await expect(page.locator(".kpis dl", { hasText: "Orders" }).locator("visible=true").first()).not.toContainText(/^Orders\s*0$/);
  await expect(page.locator(".barlist").first()).toContainText("Indigo A-line");

  for (const kind of ["days", "products", "states", "customers"]) {
    const file = await page.request.get(`/admin/reports/export?kind=${kind}`);
    expect(file.headers()["content-type"], kind).toContain("text/csv");
  }
  expect(await (await page.request.get("/admin/reports/export?kind=products")).text()).toContain("Indigo A-line");
  expect((await page.request.get("/admin/reports/export?kind=nope")).status()).toBe(400);

  // a day long ago has none of it
  await page.goto("/admin/reports?from=2020-01-01&to=2020-01-31");
  await expect(page.getByText("No orders in these days.")).toBeVisible();
  expect(number).toMatch(/^LI-/);
});

test("a state can have its own shipping fee, and invoices say what GST is included", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/admin/settings");
  await page.getByLabel("Shipping fee (₹)").fill("80");
  await page.getByLabel(/Different fee for some states/).fill("Narnia = 100");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("isn’t right")).toBeVisible();
  await page.getByLabel(/Different fee for some states/).fill("Kerala = 120");
  await page.getByLabel("GST rate on invoices (%)").fill("12");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const shopper = await visitor(browser);
  await addToCart(shopper.page, "indigo-a-line", "M");
  const phone = newPhone();
  await expect.poll(async () => {
    await shopper.page.goto("/checkout");
    await fillCheckout(shopper.page, phone, { state: "Kerala" });
    return shopper.page.locator(".summary").innerText();
  }, { timeout: 30_000 }).toContain("₹120");
  await shopper.page.getByLabel("State").selectOption("Gujarat");
  await expect(shopper.page.locator(".summary")).toContainText("₹80");
  await expect(shopper.page.locator(".summary")).not.toContainText("₹120");

  // an order from Kerala is charged the Kerala fee, and its invoice shows the GST inside the total
  await shopper.page.getByLabel("State").selectOption("Kerala");
  await shopper.page.getByText("Cash on delivery", { exact: true }).click();
  await shopper.page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(shopper.page).toHaveURL(/\/order\/LI-/);
  const number = shopper.page.url().split("/").pop()!;
  await page.goto(`/admin/orders?q=${number}`);
  await page.locator(".index-row", { hasText: number }).locator("visible=true").click();
  await expect(page).toHaveURL(/\/admin\/orders\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await page.goto(`/admin/print?ids=${id}&type=invoice`);
  await expect(page.locator(".sheet")).toContainText("Includes GST at 12%");
  await expect(page.locator(".sheet")).toContainText("₹120");

  await page.goto("/admin/settings");
  await page.getByLabel(/Different fee for some states/).fill("");
  await page.getByLabel("GST rate on invoices (%)").fill("5");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
});

test("the staff page lists admins, refuses a short password, and is closed to signed-out visitors", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/staff");
  await expect(page.getByRole("heading", { name: "Staff" })).toBeVisible();
  await expect(page.locator(".index-row").locator("visible=true")).toHaveCount(1);
  await page.getByLabel("Email").fill("helper@example.com");
  await page.getByLabel(/^Password/).fill("short");
  await page.getByRole("button", { name: "Add helper" }).click();
  // the browser's own length check stops it before the server is asked
  await expect(page.getByRole("heading", { name: "Staff" })).toBeVisible();
});

test("signed-out visitors get no reports and no staff", async ({ page }) => {
  for (const path of ["/admin/reports", "/admin/staff"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
  expect((await page.request.get("/admin/reports/export?kind=days", { maxRedirects: 0 })).status()).toBeGreaterThanOrEqual(300);
});
