// Placing orders: totals, stock, payment verification, limits and failures.
import { expect, test } from "@playwright/test";
import { addToCart, control, fakeRazorpay, fillCheckout, newPhone, orderBy, ordersFor, resetLimits, sql, stockOf, visitor, codOrder } from "./helpers";

test.beforeEach(resetLimits);

test("cash on delivery: order placed, stock reduced, cart emptied, customer sees it", async ({ browser }) => {
  const { page } = await visitor(browser);
  const before = await stockOf("indigo-a-line", "M");
  const { number, phone } = await codOrder(page);
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  expect(await stockOf("indigo-a-line", "M")).toBe(before - 1);
  const o = await orderBy(number);
  expect([o.status, o.payment_status, o.subtotal, o.shipping_fee, o.total, o.phone]).toEqual(["placed", "cod_pending", 149900, 8000, 157900, phone]);
  await expect(page.locator(".bag").first()).toHaveAttribute("aria-label", "Cart, 0 items");
});

test("online payment: verified signature places the order once and reduces stock", async ({ browser }) => {
  const { page } = await visitor(browser);
  await fakeRazorpay(page, "pay");
  const before = await stockOf("mustard-set", "M");
  const phone = newPhone();
  await addToCart(page, "mustard-set", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page).toHaveURL(/\/order\/LI-/);
  const [o] = await ordersFor(phone);
  expect([o.status, o.payment_status, o.total]).toEqual(["placed", "paid", 257900]);
  expect(await stockOf("mustard-set", "M")).toBe(before - 1);
  const opened = (await control()).razorpayOrders.find((r) => r.receipt === o.order_number)!;
  expect(opened.amount).toBe(o.total);
});

test("a forged payment signature places nothing", async ({ browser }) => {
  const { page } = await visitor(browser);
  await fakeRazorpay(page, "forge");
  const before = await stockOf("mustard-set", "M");
  const phone = newPhone();
  await addToCart(page, "mustard-set", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText("This payment could not be verified.")).toBeVisible();
  const [o] = await ordersFor(phone);
  expect([o.status, o.payment_status]).toEqual(["pending_payment", "pending"]);
  expect(await stockOf("mustard-set", "M")).toBe(before);
});

test("closing the payment window keeps the cart and places nothing", async ({ browser }) => {
  const { page } = await visitor(browser);
  await fakeRazorpay(page, "dismiss");
  const phone = newPhone();
  await addToCart(page, "mustard-set", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText("Payment was not completed. Your cart is saved.")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Asha Patel");
  expect((await ordersFor(phone))[0].status).toBe("pending_payment");
});

test("if Razorpay is down, no half order is left and the customer is told", async ({ browser }) => {
  const { page } = await visitor(browser);
  await fakeRazorpay(page, "pay");
  await control({ failRazorpay: 1 });
  const phone = newPhone();
  await addToCart(page, "mustard-set", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText("Something went wrong on our side")).toBeVisible();
  expect(await ordersFor(phone)).toHaveLength(0);
});

test("a database outage shows an honest message and places nothing", async ({ browser }) => {
  const { page } = await visitor(browser);
  const phone = newPhone();
  await addToCart(page, "indigo-a-line", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByText("Cash on delivery", { exact: true }).click();
  await control({ failRest: 20 });
  await page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /went wrong|did not go through/ })).toBeVisible();
  await control({ failRest: 0 });
  expect(await ordersFor(phone)).toHaveLength(0);
});

test("a price raised after the cart was filled is shown before anything is charged", async ({ browser }) => {
  const { page } = await visitor(browser);
  const phone = newPhone();
  await addToCart(page, "navy-festive", "L");
  await page.goto("/checkout");
  await sql("update products set price = 199900 where slug = 'navy-festive'");
  await fillCheckout(page, phone);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText(/price or the shipping fee has changed/)).toBeVisible();
  expect(await ordersFor(phone)).toHaveLength(0);
  await expect(page.locator("#content .totals .grand")).toContainText("2,079");
  await sql("update products set price = 189900 where slug = 'navy-festive'");
});

test("the last piece goes to one buyer; the second is told it is gone", async ({ browser }) => {
  const first = await visitor(browser), second = await visitor(browser);
  await addToCart(second.page, "last-one", "M");
  await codOrder(first.page, newPhone(), "last-one", "M");
  await second.page.goto("/checkout");
  const phone = newPhone();
  await fillCheckout(second.page, phone);
  const submit = second.page.getByRole("button", { name: /Place cash on delivery order|^Pay ₹/ });
  if (await submit.isEnabled()) await submit.click();
  await expect(second.page.getByRole("alert").filter({ hasText: /No longer available|Only 0 left/ }).first()).toBeVisible();
  expect(await ordersFor(phone)).toHaveLength(0);
  expect(await stockOf("last-one", "M")).toBe(0);
});

test("cash on delivery holds at most four pieces", async ({ browser }) => {
  const { page } = await visitor(browser);
  await addToCart(page, "indigo-a-line", "M", 5);
  await page.goto("/checkout");
  await expect(page.getByText(/up to 4 pieces/)).toBeVisible();
  await expect(page.getByRole("radio", { name: /Cash on delivery/ })).toBeDisabled();
});

test("one visitor can place only three cash orders an hour", async ({ browser }) => {
  const { page } = await visitor(browser);
  for (let i = 0; i < 3; i++) await codOrder(page, newPhone());
  const phone = newPhone();
  await addToCart(page, "indigo-a-line", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByText("Cash on delivery", { exact: true }).click();
  await page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(page.getByText("Cash on delivery isn’t available right now")).toBeVisible();
  expect(await ordersFor(phone)).toHaveLength(0);
});

test("a double click places one order", async ({ browser }) => {
  const { page } = await visitor(browser);
  const phone = newPhone();
  await addToCart(page, "indigo-a-line", "M");
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByText("Cash on delivery", { exact: true }).click();
  await page.getByRole("button", { name: "Place cash on delivery order" }).dblclick();
  await expect(page).toHaveURL(/\/order\/LI-/);
  expect(await ordersFor(phone)).toHaveLength(1);
});

test("invalid details are refused and kept for correction", async ({ browser }) => {
  const { page } = await visitor(browser);
  await addToCart(page, "indigo-a-line", "M");
  await page.goto("/checkout");
  await fillCheckout(page, "1234567890");
  await page.getByText("Cash on delivery", { exact: true }).click();
  await page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(page.getByText("Enter a 10-digit mobile number.")).toBeVisible();
  await expect(page.getByLabel("City")).toHaveValue("Surat");
});

test("a tampered cart in the browser cannot set a price or break the page", async ({ browser }) => {
  const { page } = await visitor(browser);
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("lookin-cart", JSON.stringify([{ variantId: "not-real", qty: 3, price: 1 }, "junk", null, { variantId: 5, qty: -2 }])));
  await page.goto("/checkout");
  await expect(page.locator("#content").getByText("A kurti that is no longer in the shop")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Pay|Place/ })).toBeDisabled();
  await page.evaluate(() => localStorage.setItem("lookin-cart", "{not json"));
  await page.reload();
  await expect(page.locator("#content").getByText("Your cart is empty.")).toBeVisible();
});
