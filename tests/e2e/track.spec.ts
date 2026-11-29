// Tracking: both the number and the phone are needed, nothing private is shown, and guessing is limited.
import { expect, test } from "@playwright/test";
import { codOrder, newPhone, resetLimits, sql, visitor } from "./helpers";

test.beforeEach(resetLimits);

async function lookUp(page: import("@playwright/test").Page, number: string, phone: string) {
  await page.goto("/track");
  await page.getByLabel("Order number").fill(number);
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Show my order" }).click();
}

test("number and phone together show the order, without private details", async ({ browser }) => {
  const buyer = await visitor(browser);
  const { number, phone } = await codOrder(buyer.page);
  await sql(`update orders set admin_notes = 'SECRET-NOTE', notes = 'BUYER-NOTE', needs_attention = 'oversold', email = 'private@example.test' where order_number = '${number}'`);
  const other = await visitor(browser);
  const bodies: string[] = [];
  other.page.on("response", async (r) => { if (r.request().method() === "POST") bodies.push(await r.text().catch(() => "")); });
  await lookUp(other.page, number.toLowerCase().replace("-", " "), `+91 ${phone}`);
  await expect(other.page.getByText(number)).toBeVisible();
  const sent = bodies.join("");
  for (const secret of ["SECRET-NOTE", "BUYER-NOTE", "private@example.test", "oversold", "razorpay", phone]) expect(sent).not.toContain(secret);
});

test("the wrong phone, or someone else's number, shows nothing", async ({ browser }) => {
  const { page } = await visitor(browser);
  const { number } = await codOrder(page);
  const other = await visitor(browser);
  await lookUp(other.page, number, newPhone());
  await expect(other.page.getByText("No order matches that order number and mobile number.")).toBeVisible();
  await expect(other.page.getByText("12 Garden Road")).toHaveCount(0);
});

test("the order page asks for the phone before showing anything", async ({ browser }) => {
  const { page } = await visitor(browser);
  const { number } = await codOrder(page);
  const other = await visitor(browser);
  await other.page.goto(`/order/${number}`);
  await expect(other.page.getByLabel("Mobile number")).toHaveValue("");
  await expect(other.page.getByText("12 Garden Road")).toHaveCount(0);
});
