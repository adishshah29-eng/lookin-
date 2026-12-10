// Shared steps for the browser tests. Everything talks to the local stand-in, never a real service.
import { createHmac } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";

const stub = () => `http://localhost:${process.env.STUB_PORT}`;
export const SECRET = { razorpay: "stand-in-secret", webhook: "stand-in-webhook" };
export const ADMIN = { email: "admin@example.test", password: "stand-in-only" };
export const VISITOR_ACCOUNT = { email: "visitor@example.test", password: "stand-in-only" };

export async function sql<T = Record<string, unknown>>(query: string): Promise<T[]> {
  const response = await fetch(`${stub()}/__sql`, { method: "POST", body: query });
  const body = await response.json();
  if (!response.ok) throw new Error(body.message);
  return body;
}
export async function control(set?: { failRest?: number; failRazorpay?: number; failRpc?: string; loseReply?: string }) {
  const response = await fetch(`${stub()}/__control`, { method: "POST", body: set ? JSON.stringify(set) : "" });
  return response.json() as Promise<{ razorpayOrders: { id: string; amount: number; receipt: string }[]; files: string[] }>;
}
export const resetLimits = () => sql("delete from rate_hits");

let visitors = 0, phones = 0;
/** A different internet address and phone each time, so the limits never trip a test by accident. */
export const newAddress = () => `10.${Math.floor(Math.random() * 200)}.${++visitors % 250}.${Math.floor(Math.random() * 250)}`;
export const newPhone = () => `9${String(100000000 + Math.floor(Math.random() * 899999999) + ++phones).slice(0, 9)}`;
export const visitor = async (browser: Browser) => {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": newAddress() } });
  return { context, page: await context.newPage() };
};

export const stockOf = async (slug: string, size: string) =>
  (await sql<{ stock: number }>(`select v.stock from product_variants v join products p on p.id = v.product_id where p.slug = '${slug}' and v.size = '${size}'`))[0].stock;
export const orderBy = async (number: string) => (await sql(`select * from orders where order_number = '${number}'`))[0];
export const ordersFor = (phone: string) => sql(`select * from orders where phone = '${phone}' order by created_at`);

export async function addToCart(page: Page, slug: string, size: string, times = 1) {
  await page.goto(`/product/${slug}`);
  await page.locator(".size", { hasText: new RegExp(`^${size}$`) }).locator("visible=true").click();
  for (let i = 0; i < times; i++) {
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page.getByRole("button", { name: "Close cart" }).click();
  }
}

export const DETAILS = { name: "Asha Patel", address1: "12 Garden Road", city: "Surat", state: "Gujarat", pincode: "395001" };
export async function fillCheckout(page: Page, phone: string, extra: Partial<typeof DETAILS & { notes: string }> = {}) {
  const d = { ...DETAILS, ...extra };
  await page.getByLabel("Full name").fill(d.name);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel("Address", { exact: true }).fill(d.address1);
  await page.getByLabel("City").fill(d.city);
  await page.getByLabel("State").selectOption(d.state);
  await page.getByLabel("Pincode").fill(d.pincode);
  if (d.notes) await page.getByLabel("Note for the shop").fill(d.notes);
}

/** Places a cash order through the shop and returns its number. */
export async function codOrder(page: Page, phone = newPhone(), slug = "indigo-a-line", size = "M") {
  await addToCart(page, slug, size);
  await page.goto("/checkout");
  await fillCheckout(page, phone);
  await page.getByText("Cash on delivery", { exact: true }).click();
  await page.getByRole("button", { name: "Place cash on delivery order" }).click();
  await expect(page).toHaveURL(/\/order\/LI-[A-Z0-9]+/);
  return { number: page.url().split("/").pop()!, phone };
}

export type PayMode = "pay" | "forge" | "dismiss";
/** Stands in for Razorpay's window: pays, sends a forged signature, or closes it. */
export async function fakeRazorpay(page: Page, mode: PayMode, beforePaying?: (razorpayOrderId: string) => Promise<unknown>) {
  await page.exposeFunction("__sign", async (orderId: string, paymentId: string) => {
    await beforePaying?.(orderId);
    return createHmac("sha256", mode === "forge" ? "wrong-secret" : SECRET.razorpay).update(`${orderId}|${paymentId}`).digest("hex");
  });
  await page.route("https://checkout.razorpay.com/v1/checkout.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.__opened = [];
        window.Razorpay = class {
          constructor(options) { this.options = options; }
          async open() {
            window.__opened.push({ amount: this.options.amount, order_id: this.options.order_id });
            if (${JSON.stringify(mode)} === "dismiss") return this.options.modal.ondismiss();
            const payment = "pay_" + this.options.order_id;
            this.options.handler({ razorpay_order_id: this.options.order_id, razorpay_payment_id: payment,
              razorpay_signature: await window.__sign(this.options.order_id, payment) });
          }
        };`,
    }));
}

export async function signIn(page: Page, account = ADMIN) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Log in" }).click();
  // wait for the session to exist before going anywhere else
  if (account === ADMIN) await expect(page).toHaveURL(/\/admin$/);
}

/** Calls the webhook the way Razorpay does. */
export async function webhook(base: string, body: unknown, secret = SECRET.webhook) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  return fetch(`${base}/api/razorpay/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-razorpay-signature": createHmac("sha256", secret).update(raw).digest("hex") },
    body: raw,
  });
}
export const captured = (order_id: string, amount: number, id = `pay_${order_id}`) =>
  ({ event: "payment.captured", payload: { payment: { entity: { id, order_id, amount } } } });

/** An order written straight into the stand-in database, with one Indigo kurta (size M) on it. */
export async function seedOrder(change: Partial<{ phone: string; status: string; payment: string; method: string; razorpayId: string; paymentId: string; taken: boolean }> = {}) {
  const o = { phone: newPhone(), status: "pending_payment", payment: "pending", method: "online", razorpayId: "", paymentId: "", taken: false, ...change };
  const text = (v: string) => (v ? `'${v}'` : "null");
  const [row] = await sql<{ id: string; order_number: string }>(
    `insert into orders (customer_name, phone, address_line1, city, state, pincode, payment_method, payment_status, status, subtotal, total, razorpay_order_id, razorpay_payment_id)
     values ('Seeded Buyer', '${o.phone}', 'Road 1', 'Surat', 'Gujarat', '395001', '${o.method}', '${o.payment}', '${o.status}', 149900, 149900, ${text(o.razorpayId)}, ${text(o.paymentId)}) returning id, order_number`);
  await sql(`insert into order_items (order_id, product_id, variant_id, product_name, size, unit_price, qty, stock_deducted)
     select '${row.id}', p.id, v.id, p.name, v.size, 149900, 1, ${o.taken} from products p join product_variants v on v.product_id = p.id where p.slug = 'indigo-a-line' and v.size = 'M'`);
  return { id: row.id, number: row.order_number, phone: o.phone };
}

/** A hidden product of the admin's own to edit, with these sizes and stock. */
export async function seedProduct(slug: string, sizes: Record<string, number>) {
  const [{ id }] = await sql<{ id: string }>(`insert into products (slug, name, price, is_active) values ('${slug}', '${slug}', 100000, false) returning id`);
  let position = 0;
  for (const [size, stock] of Object.entries(sizes)) await sql(`insert into product_variants (product_id, size, stock, position) values ('${id}', '${size}', ${stock}, ${position++})`);
  return id;
}
export const sizesOf = (id: string) =>
  sql<{ size: string; stock: number }>(`select size, stock from product_variants where product_id = '${id}' order by position`);
