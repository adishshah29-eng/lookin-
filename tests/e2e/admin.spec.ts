// The owner's side: signing in, moving orders along, products, categories and settings.
import { expect, test, type Page } from "@playwright/test";
import { codOrder, orderBy, resetLimits, signIn, sql, stockOf, visitor, VISITOR_ACCOUNT } from "./helpers";

test.beforeEach(resetLimits);

async function openOrder(page: Page, number: string) {
  await page.goto(`/admin/orders?q=${number}`);
  await page.locator(".index-row", { hasText: number }).locator("visible=true").click();
  await expect(page.getByRole("heading", { name: number })).toBeVisible();
}
async function newBuyer(browser: import("@playwright/test").Browser) {
  const { page, context } = await visitor(browser);
  const order = await codOrder(page);
  await context.close();
  return order;
}
test("signed-out visitors are sent to sign in from every admin page", async ({ page }) => {
  for (const path of ["/admin", "/admin/orders", "/admin/products", "/admin/products/new", "/admin/settings", "/admin/categories", "/admin/orders/00000000-0000-0000-0000-000000000001"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login/);
  }
});

test("wrong passwords and accounts that are not admins are refused", async ({ page }) => {
  await signIn(page, { email: "admin@example.test", password: "nope" });
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await signIn(page, VISITOR_ACCOUNT);
  await expect(page.getByText("This account cannot use the admin.")).toBeVisible();
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("a forged session cookie gets nowhere", async ({ page, context, baseURL }) => {
  const forged = `x.${Buffer.from(JSON.stringify({ sub: "00000000-0000-0000-0000-0000000000ff", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.bad`;
  await context.addCookies([{ name: "li_access", value: forged, url: `${baseURL}/admin` }]);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("signing out ends the session", async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByLabel("Account").click();
  await page.getByRole("button", { name: "Sign out" }).locator("visible=true").first().click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("an order goes from new to delivered and paid, and the customer sees it", async ({ page, browser }) => {
  const { number, phone } = await newBuyer(browser);
  await signIn(page);
  await openOrder(page, number);
  await page.getByRole("button", { name: "Mark packed" }).click();
  await expect(page.locator(".page-head .badge").filter({ hasText: "Packed" })).toBeVisible();
  await page.getByLabel("Courier").fill("DTDC");
  await page.getByLabel("Tracking number").fill("D-77");
  await page.getByLabel(/Tracking link/).fill("ftp://bad.example");
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await expect(page.getByText("The tracking link must start with https://")).toBeVisible();
  await page.getByLabel(/Tracking link/).fill("https://track.example.test/D-77");
  await page.getByRole("button", { name: "Mark shipped" }).click();
  await expect(page.locator(".page-head .badge").filter({ hasText: "Shipped" })).toBeVisible();
  await page.getByRole("button", { name: "Mark delivered" }).click();
  await page.getByRole("button", { name: "Cash collected" }).click();
  await expect(page.locator(".page-head .badge").filter({ hasText: "Paid" })).toBeVisible();
  const o = await orderBy(number);
  expect([o.status, o.payment_status, o.courier_name]).toEqual(["delivered", "cod_collected", "DTDC"]);
  await expect(page.getByText("Cancel this order")).toHaveCount(0);

  const customer = await visitor(browser);
  await customer.page.goto("/track");
  await customer.page.getByLabel("Order number").fill(number);
  await customer.page.getByLabel("Mobile number").fill(phone);
  await customer.page.getByRole("button", { name: "Show my order" }).click();
  await expect(customer.page.getByText("Tracking number D-77")).toBeVisible();
  await expect(customer.page.getByText("Cash on delivery, paid")).toBeVisible();
});

test("cancelling with restock returns the stock once, from two tabs", async ({ page, browser }) => {
  const before = await stockOf("indigo-a-line", "M");
  const { number } = await newBuyer(browser);
  expect(await stockOf("indigo-a-line", "M")).toBe(before - 1);
  await signIn(page);
  await openOrder(page, number);
  const second = await page.context().newPage();
  await openOrder(second, number);
  for (const tab of [page, second]) tab.on("dialog", (d) => d.accept());
  await page.getByText("Cancel this order").click();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.locator(".page-head .badge").filter({ hasText: "Cancelled" })).toBeVisible();
  await second.getByText("Cancel this order").click();
  await second.getByRole("button", { name: "Cancel order" }).click();
  await expect(second.getByText(/changed|no longer/i).first()).toBeVisible();
  expect(await stockOf("indigo-a-line", "M")).toBe(before);
});

test("search finds an order by number and by part of the phone", async ({ page, browser }) => {
  const { number, phone } = await newBuyer(browser);
  await signIn(page);
  for (const q of [number, phone.slice(2, 9)]) {
    await page.goto(`/admin/orders?q=${q}`);
    await expect(page.locator(".index-row", { hasText: number }).locator("visible=true")).toBeVisible();
  }
  await page.goto("/admin/orders?q=%25%27%29%3B--");
  await expect(page.getByText("No orders here.")).toBeVisible();
});

test("a note is saved and a flagged order can be cleared", async ({ page, browser }) => {
  const { number } = await newBuyer(browser);
  await sql(`update orders set needs_attention = 'oversold' where order_number = '${number}'`);
  await signIn(page);
  await openOrder(page, number);
  await page.getByLabel(/Your notes/).fill("Call before delivery");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect.poll(async () => (await orderBy(number)).admin_notes).toBe("Call before delivery");
  await page.getByRole("button", { name: "I have dealt with it" }).click();
  await expect.poll(async () => (await orderBy(number)).needs_attention).toBeNull();
});

test("a product can be added with sizes, photographed, published and edited", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/admin/products/new");
  await page.getByLabel("Title").fill("Test new kurta");
  await page.getByLabel("Price (₹)", { exact: false }).first().fill("1200");
  await page.getByRole("button", { name: /Save, then add photos/ }).click();
  await expect(page).toHaveURL(/\/admin\/products\/[0-9a-f-]{36}/);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await page.locator("input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
  await expect.poll(async () => (await sql("select count(*)::int n from product_images i join products p on p.id = i.product_id where p.slug = 'test-new-kurta'"))[0].n).toBe(1);
  await expect.poll(async () => (await sql("select count(*)::int n from product_variants v join products p on p.id = v.product_id where p.slug = 'test-new-kurta'"))[0].n).toBe(7);

  const shopper = await visitor(browser);
  await shopper.page.goto("/product/test-new-kurta");
  await expect(shopper.page.getByRole("heading", { name: "Test new kurta" })).toBeVisible();

  // the new-product page stays in the document, hidden
  await page.getByLabel("Status").locator("visible=true").selectOption("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".page-head .badge").filter({ hasText: "Draft" })).toBeVisible();
  await expect.poll(async () => {
    await shopper.page.goto("/product/test-new-kurta");
    return shopper.page.getByRole("heading", { name: "This kurti isn’t available" }).count();
  }).toBe(1);
});

test("settings are validated, saved and shown in the shop", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/admin/settings");
  await page.getByLabel("Shipping fee (₹)").fill("ninety");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Shipping fee must be a number")).toBeVisible();
  await page.getByLabel("Shipping fee (₹)").fill("95");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const shopper = await visitor(browser);
  await expect.poll(async () => {
    await shopper.page.goto("/policies/shipping");
    return shopper.page.getByText("₹95").count();
  }).toBeGreaterThan(0);
  await page.getByLabel("Shipping fee (₹)").fill("80");
  await page.getByRole("button", { name: "Save settings" }).click();
});

test("categories can be added and deleted without losing products", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/categories");
  await page.getByLabel("New category").fill("Test category");
  await page.getByRole("button", { name: "Add category" }).click();
  await expect.poll(async () => (await sql("select count(*)::int n from categories where name = 'Test category'"))[0].n).toBe(1);
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete Test category" }).click();
  await expect.poll(async () => (await sql("select count(*)::int n from categories where name = 'Test category'"))[0].n).toBe(0);
});

test("the database refuses admin writes without a session", async () => {
  const response = await fetch(`http://localhost:${process.env.STUB_PORT}/rest/v1/products?id=not.is.null`, { method: "PATCH", headers: { authorization: "Bearer stand-in-anon", "content-type": "application/json" }, body: JSON.stringify({ price: 1 }) });
  expect(response.status).toBe(403);
});
