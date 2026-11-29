// The Razorpay webhook: signatures, amounts, repeats, late payments and odd bodies.
import { expect, test } from "@playwright/test";
import { captured, orderBy, seedOrder, stockOf, webhook } from "./helpers";

/** An online order waiting for payment, written straight to the stand-in database. */
const waiting = async (razorpayId: string, status = "pending_payment") => (await seedOrder({ razorpayId, status })).number;

test("a signed capture places the order once, however often it arrives", async ({ baseURL }) => {
  const number = await waiting("order_hook_1");
  const before = await stockOf("indigo-a-line", "M");
  for (let i = 0; i < 3; i++) expect((await webhook(baseURL!, captured("order_hook_1", 149900))).status).toBe(200);
  const o = await orderBy(number);
  expect([o.status, o.payment_status]).toEqual(["placed", "paid"]);
  expect(await stockOf("indigo-a-line", "M")).toBe(before - 1);
});

test("a wrong or missing signature changes nothing", async ({ baseURL }) => {
  const number = await waiting("order_hook_2");
  expect((await webhook(baseURL!, captured("order_hook_2", 149900), "not-the-secret")).status).toBe(400);
  const unsigned = await fetch(`${baseURL}/api/razorpay/webhook`, { method: "POST", body: JSON.stringify(captured("order_hook_2", 149900)) });
  expect(unsigned.status).toBe(400);
  expect((await orderBy(number)).status).toBe("pending_payment");
});

test("a capture for the wrong amount is not accepted", async ({ baseURL }) => {
  const number = await waiting("order_hook_3");
  expect((await webhook(baseURL!, captured("order_hook_3", 100))).status).toBe(200);
  expect((await orderBy(number)).status).toBe("pending_payment");
});

test("other events and unknown orders are accepted and ignored", async ({ baseURL }) => {
  expect((await webhook(baseURL!, { event: "order.paid" })).status).toBe(200);
  expect((await webhook(baseURL!, captured("order_not_ours", 1))).status).toBe(200);
  expect((await webhook(baseURL!, { event: "payment.captured", payload: {} })).status).toBe(200);
});

test("a signed but unreadable body is refused without an error page", async ({ baseURL }) => {
  for (const body of ["not json", "", "null", "[1]"]) {
    const response = await webhook(baseURL!, body);
    expect(response.status, body).toBeLessThan(500);
  }
});

test("money for a cancelled order is flagged for the owner, stock untouched", async ({ baseURL }) => {
  const number = await waiting("order_hook_4", "cancelled");
  const before = await stockOf("indigo-a-line", "M");
  expect((await webhook(baseURL!, captured("order_hook_4", 149900))).status).toBe(200);
  const o = await orderBy(number);
  expect([o.status, o.payment_status, o.needs_attention]).toEqual(["cancelled", "paid", "paid_after_cancel"]);
  expect(await stockOf("indigo-a-line", "M")).toBe(before);
});
