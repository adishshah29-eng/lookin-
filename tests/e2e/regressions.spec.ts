// One test for each fault found in the review pass. Each failed before its fix.
import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  addToCart, captured, codOrder, control, fakeRazorpay, fillCheckout, newPhone, orderBy, ordersFor, resetLimits,
  seedOrder, seedProduct, signIn, sizesOf, sql, stockOf, visitor, webhook,
} from "./helpers";

test.beforeEach(async () => {
  await resetLimits();
  await control({ failRest: 0, failRazorpay: 0, failRpc: "", loseReply: "" });
});

const COD_BUTTON = "Place cash on delivery order";
const content = (page: Page) => page.locator("#content");
const shown = (page: Page, selector: string) => page.locator(selector).locator("visible=true");

/** A visitor with one kurti in the cart, on the filled-in checkout page, set to pay cash. */
async function ready(browser: Browser, phone = newPhone(), slug = "indigo-a-line", size = "M") {
  const { page } = await visitor(browser);
  await addToCart(page, slug, size);
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByText("Cash on delivery", { exact: true }).click();
  return { page, phone };
}
const placedOr = (page: Page) =>
  Promise.race([page.waitForURL(/\/order\/LI-/), content(page).getByRole("alert").first().waitFor()]);
/** The server gets and handles the next form send, but the answer never reaches the browser. */
async function loseNextAnswer(page: Page, path: string) {
  let lost = false;
  await page.route(`**${path}`, async (route) => {
    if (route.request().method() !== "POST" || lost) return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort();
  });
}
const offline = (page: Page) => page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.fallback()));

test.describe("orders", () => {
  test("trying again after a lost answer does not place a second cash order", async ({ browser }) => {
    const before = await stockOf("indigo-a-line", "M");
    const { page, phone } = await ready(browser);
    await loseNextAnswer(page, "/checkout");
    await page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(page.getByText("That did not go through.")).toBeVisible();
    await page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(page).toHaveURL(/\/order\/LI-/);
    expect(await ordersFor(phone)).toHaveLength(1);
    expect(await stockOf("indigo-a-line", "M")).toBe(before - 1);
  });

  test("pressing Pay again after closing the window reuses the same payment", async ({ browser }) => {
    const { page } = await visitor(browser);
    await fakeRazorpay(page, "dismiss");
    const phone = newPhone();
    await addToCart(page, "mustard-set", "M");
    await page.goto("/checkout");
    await fillCheckout(page, phone);
    for (let i = 1; i <= 3; i++) {
      await page.getByRole("button", { name: /^Pay ₹/ }).click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __opened: unknown[] }).__opened?.length ?? 0)).toBe(i);
      await expect(page.getByRole("button", { name: /^Pay ₹/ })).toBeEnabled();
    }
    const opened = await page.evaluate(() => (window as unknown as { __opened: { order_id: string }[] }).__opened.map((o) => o.order_id));
    expect(new Set(opened).size).toBe(1);
    expect(await ordersFor(phone)).toHaveLength(1);
  });

  test("unpaid orders made with someone's number do not block that customer", async ({ browser }) => {
    const phone = newPhone();
    for (let i = 0; i < 5; i++) await seedOrder({ phone });
    const { number } = await codOrder((await visitor(browser)).page, phone);
    expect((await orderBy(number)).status).toBe("placed");
  });

  test("the five-an-hour limit holds when orders arrive at the same moment", async ({ browser }) => {
    const phone = newPhone();
    const buyers = [];
    for (let i = 0; i < 8; i++) buyers.push(await ready(browser, phone));
    await Promise.all(buyers.map(({ page }) => page.getByRole("button", { name: COD_BUTTON }).click()));
    await Promise.all(buyers.map(({ page }) => placedOr(page)));
    expect((await ordersFor(phone)).length).toBeLessThanOrEqual(5);
  });

  test("a refused order does not use up the shop's cash-on-delivery allowance", async ({ browser }) => {
    const phone = newPhone();
    for (let i = 0; i < 5; i++) await seedOrder({ phone, status: "placed", method: "cod", payment: "cod_pending" });
    await sql("insert into rate_hits (key) select 'cod:shop' from generate_series(1, 24)");
    const refused = await ready(browser, phone);
    await refused.page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(refused.page.getByText("Several orders were just placed")).toBeVisible();
    const honest = await ready(browser);
    await honest.page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(honest.page).toHaveURL(/\/order\/LI-/);
  });

  test("cash on delivery is held back when its limit cannot be checked", async ({ browser }) => {
    const { page, phone } = await ready(browser);
    await control({ failRpc: "hit_limit" });
    await page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(page.getByText("Cash on delivery isn’t available right now")).toBeVisible();
    expect(await ordersFor(phone)).toHaveLength(0);
  });

  test("an order whose confirmation answer is lost is kept, not deleted", async ({ browser }) => {
    const { page, phone } = await ready(browser);
    await control({ loseReply: "confirm_order" });
    await page.getByRole("button", { name: COD_BUTTON }).click();
    await expect(page).toHaveURL(/\/order\/LI-/);
    const orders = await ordersFor(phone);
    expect(orders.map((o) => o.status)).toEqual(["placed"]);
  });

  test("two buyers of the last piece for cash: only one order is accepted", async ({ browser }) => {
    await sql("update product_variants set stock = 1 where size = 'XL' and product_id = (select id from products where slug = 'maroon-anarkali')");
    const buyers = [await ready(browser, newPhone(), "maroon-anarkali", "XL"), await ready(browser, newPhone(), "maroon-anarkali", "XL")];
    await Promise.all(buyers.map(({ page }) => page.getByRole("button", { name: COD_BUTTON }).click()));
    await Promise.all(buyers.map(({ page }) => placedOr(page)));
    const orders = (await Promise.all(buyers.map((b) => ordersFor(b.phone)))).flat();
    expect(orders.map((o) => [o.status, o.needs_attention])).toEqual([["placed", null]]);
    expect(await stockOf("maroon-anarkali", "XL")).toBe(0);
    await sql("update product_variants set stock = 9 where size = 'XL' and product_id = (select id from products where slug = 'maroon-anarkali')");
  });

  test("going back to checkout after ordering shows the empty cart, not 'Opening'", async ({ browser }) => {
    const { page } = await visitor(browser);
    await codOrder(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(content(page).getByText("Your cart is empty.")).toBeVisible();
  });

  test("paying for an order the shop has cancelled says so", async ({ browser }) => {
    const { page } = await visitor(browser);
    await fakeRazorpay(page, "pay", (id) => sql(`update orders set status = 'cancelled' where razorpay_order_id = '${id}'`));
    const phone = newPhone();
    await addToCart(page, "mustard-set", "M");
    await page.goto("/checkout");
    await fillCheckout(page, phone);
    await page.getByRole("button", { name: /^Pay ₹/ }).click();
    await expect(page.getByText(/this order had already been cancelled/)).toBeVisible();
    expect((await ordersFor(phone))[0].needs_attention).toBe("paid_after_cancel");
  });

  test("a second payment for a paid order is flagged for the owner", async ({ baseURL }) => {
    const order = await seedOrder({ razorpayId: "order_twice", status: "placed", payment: "paid", paymentId: "pay_first" });
    expect((await webhook(baseURL!, captured("order_twice", 149900, "pay_first"))).status).toBe(200);
    expect((await orderBy(order.number)).needs_attention).toBeNull();
    expect((await webhook(baseURL!, captured("order_twice", 149900, "pay_second"))).status).toBe(200);
    expect((await orderBy(order.number)).needs_attention).toBe("duplicate_payment");
  });
});

test.describe("tracking", () => {
  const send = async (page: Page, number: string, phone: string) => {
    await shown(page, "form.lookup input[name=number]").fill(number);
    await shown(page, "form.lookup input[name=phone]").fill(phone);
    const answered = page.waitForResponse((r) => r.request().method() === "POST");
    await page.getByRole("button", { name: "Show my order" }).click();
    await (await answered).finished();
    await expect(page.getByRole("button", { name: /Looking/ })).toHaveCount(0);
  };

  test("someone guessing with a customer's number is stopped, and the customer is not", async ({ browser }) => {
    const order = await seedOrder({ status: "placed", payment: "paid" });
    const guesser = await visitor(browser);
    await guesser.page.goto("/track");
    for (let i = 0; i < 16; i++) await send(guesser.page, "LI-9999", order.phone);
    await expect(guesser.page.getByText(/Too many tries/)).toBeVisible();
    const owner = await visitor(browser);
    await owner.page.goto("/track");
    await send(owner.page, order.number, order.phone);
    await expect(owner.page.getByText(order.number, { exact: true })).toBeVisible();
    const keys = await sql<{ key: string }>("select key from rate_hits");
    expect(keys.filter((k) => k.key.includes(order.phone))).toEqual([]);
  });

  test("looking at your own order many times never locks you out", async ({ browser }) => {
    const order = await seedOrder({ status: "placed", payment: "paid" });
    const { page } = await visitor(browser);
    for (let i = 0; i < 17; i++) {
      await page.goto("/track");
      await send(page, order.number, order.phone);
      await expect(page.getByText(order.number, { exact: true })).toBeVisible();
    }
  });

  test("a second order can be looked up after leaving the page", async ({ browser }) => {
    const order = await seedOrder({ status: "placed", payment: "paid" });
    const { page } = await visitor(browser);
    await page.goto("/track");
    await send(page, order.number, order.phone);
    await shown(page, "footer a[href^='/shop']").first().click();
    await expect(page).toHaveURL(/\/shop/);
    await shown(page, "footer a[href='/track']").first().click();
    await expect(shown(page, "form.lookup")).toHaveCount(1);
  });

  test("losing the connection shows a message and keeps what was typed", async ({ browser }) => {
    const { page } = await visitor(browser);
    await page.goto("/track");
    await offline(page);
    await shown(page, "form.lookup input[name=number]").fill("LI-1001");
    await shown(page, "form.lookup input[name=phone]").fill("9876543210");
    await page.getByRole("button", { name: "Show my order" }).click();
    await expect(page.getByText(/Check your connection/)).toBeVisible();
    await expect(shown(page, "form.lookup input[name=phone]")).toHaveValue("9876543210");
  });
});

test.describe("admin", () => {
  test("cancelling does not go ahead if a payment arrived while the page was open", async ({ page }) => {
    const order = await seedOrder({ razorpayId: "order_race" });
    await signIn(page);
    await page.goto(`/admin/orders/${order.id}`);
    await sql(`select confirm_order('${order.id}', 'pay_race')`);
    page.on("dialog", (d) => d.accept());
    await page.getByText("Cancel this order").click();
    await page.getByRole("button", { name: "Cancel order" }).click();
    await expect(page.getByText(/just changed/)).toBeVisible();
    expect((await orderBy(order.number)).status).toBe("placed");
  });

  test("stock left on a cancelled order can be returned later, once", async ({ page }) => {
    const order = await seedOrder({ status: "cancelled", method: "cod", payment: "cod_pending", taken: true });
    const before = await stockOf("indigo-a-line", "M");
    await signIn(page);
    await page.goto(`/admin/orders/${order.id}`);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Return stock to the shop" }).click();
    await expect(page.getByRole("button", { name: "Return stock to the shop" })).toHaveCount(0);
    expect(await stockOf("indigo-a-line", "M")).toBe(before + 1);
  });

  test("saving stock does not overwrite a sale made while the form was open", async ({ page }) => {
    const id = await seedProduct("stock-race", { S: 5, M: 10 });
    await signIn(page);
    await page.goto(`/admin/products/${id}`);
    await expect(page.getByLabel("Title")).toBeVisible();
    await sql(`update product_variants set stock = 7 where product_id = '${id}' and size = 'M'`);
    await page.getByLabel("Stock", { exact: true }).nth(1).fill("15");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Stock for size M changed/)).toBeVisible();
    expect((await sizesOf(id))[1].stock).toBe(7);
  });

  test("sizes can be renamed into each other's names", async ({ page }) => {
    const id = await seedProduct("relabel", { S: 5, M: 6, L: 7 });
    await signIn(page);
    await page.goto(`/admin/products/${id}`);
    await page.getByLabel("Size", { exact: true }).nth(1).fill("L");
    await page.getByLabel("Size", { exact: true }).nth(2).fill("XL");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    expect(await sizesOf(id)).toEqual([{ size: "S", stock: 5 }, { size: "L", stock: 6 }, { size: "XL", stock: 7 }]);
  });

  test("a large, detailed photo uploads", async ({ page }) => {
    const id = await seedProduct("big-photo", { M: 1 });
    await signIn(page);
    await page.goto(`/admin/products/${id}`);
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1600;
      const context = canvas.getContext("2d")!;
      const image = context.createImageData(1600, 1600);
      for (let i = 0; i < image.data.length; i += 4) {
        image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.random() * 256;
        image.data[i + 3] = 255;
      }
      context.putImageData(image, 0, 0);
      const jpeg = canvas.toDataURL("image/jpeg", 0.85);
      if (jpeg.length * 0.75 < 1_100_000) throw new Error("the test photo is too small to prove anything");
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.locator("input[type=file]").setInputFiles({ name: "detail.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") });
    await expect.poll(async () => (await sql(`select count(*)::int n from product_images where product_id = '${id}'`))[0].n, { timeout: 20_000 }).toBe(1);
  });

  test("losing the connection while saving keeps what was typed", async ({ page }) => {
    const id = await seedProduct("offline-save", { M: 1 });
    await signIn(page);
    await page.goto(`/admin/products/${id}`);
    await page.getByLabel("Title").fill("A long new title");
    await offline(page);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Check your connection/)).toBeVisible();
    await expect(page.getByLabel("Title")).toHaveValue("A long new title");
  });

  test("a database hiccup shows a try-again screen that recovers", async ({ page }) => {
    await signIn(page);
    await control({ failRest: 100 });
    await page.goto("/admin/orders");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await control({ failRest: 0 });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
  });

  test("'Add product' starts empty every time", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "Add product" }).click();
    await page.getByLabel("Title").fill("First new kurta");
    await page.getByLabel("Price (₹)", { exact: true }).fill("900");
    await page.getByRole("button", { name: "Save, then add photos" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/[0-9a-f-]{36}/);
    await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Products" }).click();
    await page.getByRole("link", { name: "Add product" }).locator("visible=true").click();
    await expect(page).toHaveURL(/\/products\/new/);
    await expect(shown(page, "input[name=name]")).toHaveValue("");
  });

  test("repeated sign-in guesses are stopped", async ({ browser }) => {
    const { page } = await visitor(browser);
    await page.goto("/admin/login");
    for (let i = 0; i < 11; i++) {
      await page.getByLabel("Email").fill("admin@example.test");
      await page.getByLabel("Password").fill(`guess-${i}`);
      const answered = page.waitForResponse((r) => r.request().method() === "POST");
      await page.getByRole("button", { name: "Log in" }).click();
      await (await answered).finished();
      await expect(page.getByRole("button", { name: "Log in" })).toBeEnabled();
    }
    await expect(page.getByText(/Too many tries/)).toBeVisible();
  });

  test("the home page says exactly what its money figure counts", async ({ page }) => {
    await signIn(page);
    await expect(page.getByText("Paid, from this month’s orders")).toBeVisible();
  });
});

test.describe("pages", () => {
  test("the shop and admin refuse to be framed and send safe headers", async ({ request }) => {
    for (const path of ["/", "/checkout", "/admin/login"]) {
      const headers = (await request.get(path)).headers();
      expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
      expect(headers["x-frame-options"], path).toBe("DENY");
      expect(headers["x-content-type-options"], path).toBe("nosniff");
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    }
  });

  test("the size choices are announced as 'Size'", async ({ page }) => {
    await page.goto("/product/maroon-anarkali");
    await expect(page.getByRole("group", { name: "Size", exact: true })).toBeVisible();
  });
});
