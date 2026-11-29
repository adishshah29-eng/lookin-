// Checks on what the browser sends at checkout. Server side only; no Next imports, so the unit tests can run it.
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { MAX_LINES, MAX_QTY, STATES, type CartItem } from "./cart.ts";
import { tidyPhone } from "./phone.ts";

// invisible characters the database can't store (line breaks and tabs are fine)
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const plain = z.string().refine((v) => !HIDDEN.test(v), "Please remove unusual characters and try again.");
const text = (label: string, max: number, min = 1) =>
  plain.trim().min(min, `Enter your ${label}.`).max(max, `Your ${label} is too long.`);

export const orderInput = z.object({
  items: z
    .array(z.object({ variantId: z.uuid(), qty: z.number().int().min(1).max(MAX_QTY) }))
    .min(1, "Your cart is empty.")
    .max(MAX_LINES, "That is too many kurtis for one order."),
  customer: z.object({
    name: text("name", 80, 2),
    phone: plain.max(20, "Enter a 10-digit mobile number.").transform(tidyPhone)
      .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number.")),
    email: plain.trim().max(120, "Your email is too long.")
      .pipe(z.union([z.literal(""), z.email("That email address doesn’t look right.")])),
    address1: text("address", 160, 5),
    address2: plain.trim().max(160, "The second address line is too long."),
    city: text("city", 60, 2),
    state: z.enum(STATES, "Choose your state."),
    pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit pincode."),
    notes: plain.trim().max(300, "The note is too long."),
  }),
  paymentMethod: z.enum(["online", "cod"], "Choose how to pay."),
  /** the total the customer was shown, so they are never charged something else */
  expectedTotal: z.number().int().nonnegative(),
  /** one id per checkout attempt: sending it again finds the order already made instead of making another */
  attempt: z.uuid().optional(),
});

export const paymentProof = z.object({
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(128),
});

/** One line per size, however the browser sent them. */
export function mergeItems(items: CartItem[]) {
  const qty = new Map<string, number>();
  for (const item of items) qty.set(item.variantId, (qty.get(item.variantId) ?? 0) + item.qty);
  return [...qty].map(([variantId, n]) => ({ variantId, qty: n }));
}

/**
 * The visitor's address from X-Forwarded-For: the last one, added by the proxy nearest the shop. Anything
 * in front of it is what the visitor sent. Vercel replaces the whole header with the one real address.
 */
export const clientIp = (forwarded: string | null) => forwarded?.split(",").at(-1)!.trim() || "unknown";

/** Razorpay signs with HMAC-SHA256: the payment as "order_id|payment_id", a webhook as its raw body. */
export function signedBy(secret: string, message: string, signature: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(message).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
