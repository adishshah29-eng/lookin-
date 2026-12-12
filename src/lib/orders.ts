// What an order can do next, and how it is worded. No server imports, so the unit tests can run it.
import { z } from "zod";
import { rupees } from "./cart.ts";
import { tidyPhone } from "./phone.ts";

export type Status = "pending_payment" | "placed" | "packed" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "cod_pending" | "cod_collected" | "refunded";

export const STATUS_LABEL: Record<Status, string> = {
  pending_payment: "Payment pending", placed: "New", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
};
export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Not paid", paid: "Paid online", cod_pending: "Collect cash on delivery", cod_collected: "Cash collected", refunded: "Refunded",
};
export const ATTENTION_LABEL: Record<string, string> = {
  oversold: "Oversold: not enough stock for every item. Contact the customer or refund.",
  paid_after_cancel: "Paid after it was cancelled. Refund it in Razorpay, or contact the customer.",
  duplicate_payment: "Paid twice: look up this order in Razorpay and refund the extra payment.",
};

/** The steps a customer sees, in order. */
export const TIMELINE = [["placed", "Placed"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"]] as const;

/** Forward only. An unpaid order moves on only when a payment confirms it. */
export const nextSteps = (status: Status): Status[] =>
  ({ placed: ["packed", "shipped"], packed: ["shipped"], shipped: ["delivered"] } as Partial<Record<Status, Status[]>>)[status] ?? [];
export const canCancel = (status: Status) => status !== "delivered" && status !== "cancelled";

export const canSetPayment = (to: "cod_collected" | "refunded", status: Status, payment: PaymentStatus) =>
  to === "cod_collected"
    ? payment === "cod_pending" && (status === "shipped" || status === "delivered")
    : payment === "paid" || payment === "cod_collected";

/** The orders list's tabs, each a set of statuses (null: every order). */
export const FILTERS: [key: string, label: string, statuses: Status[] | null][] = [
  ["toship", "To ship", ["placed", "packed"]],
  ["shipped", "Shipped", ["shipped"]],
  ["delivered", "Delivered", ["delivered"]],
  ["cancelled", "Cancelled", ["cancelled"]],
  ["pending", "Payment pending", ["pending_payment"]],
  ["all", "All", null],
];

/** An order number: LI- and six random characters (new_order_number in the database), or LI-1001 style from before. */
export const ORDER_NUMBER = /^LI-(\d{4,9}|[2-9A-HJKMNP-Z]{6})$/;

/** What the owner typed in the search box: an order number, or part of a phone number. */
export function searchTerm(typed: string): { number: string } | { phone: string } | null {
  const q = typed.trim();
  const number = q.match(/^li[\s-]*([a-z\d]+)$/i);
  if (number) return { number: `LI-${number[1].toUpperCase()}` };
  // six characters with a letter are a new order number typed without LI-
  if (/^[a-z\d]{6}$/i.test(q) && /[a-z]/i.test(q)) return { number: `LI-${q.toUpperCase()}` };
  const digits = q.replace(/\D/g, "");
  if (!digits) return null;
  // four digits could be either; old order numbers are shorter than phone numbers
  return digits === q && digits.length === 4 ? { number: `LI-${digits}` } : { phone: digits.slice(-10) };
}

type Message = {
  customer_name: string; order_number: string; status: Status; total: number;
  courier_name: string; tracking_number: string; tracking_url: string;
};

/** The WhatsApp message to the customer for where their order is now. */
export function customerMessage(o: Message, shop: string) {
  const hi = `Hi ${o.customer_name.trim().split(/\s+/)[0]}, your ${shop} order ${o.order_number}`;
  switch (o.status) {
    case "pending_payment": return `${hi} (${rupees(o.total)}) is waiting: we haven’t received the payment. Can we help?`;
    case "placed": return `${hi} (${rupees(o.total)}) has been received. We will pack it soon.`;
    case "packed": return `${hi} is packed and will be sent soon.`;
    case "shipped": return [
      `${hi} has been shipped${o.courier_name ? ` via ${o.courier_name}` : ""}.`,
      o.tracking_number && `Tracking number: ${o.tracking_number}`,
      o.tracking_url && `Track it: ${o.tracking_url}`,
    ].filter(Boolean).join("\n");
    case "delivered": return `${hi} has been delivered. Thank you for shopping with us.`;
    case "cancelled": return `${hi} has been cancelled.`;
  }
}

/** Midnight on the 1st of this month in India, as a moment in time. */
export function monthStart(now: Date) {
  const IST = 5.5 * 3_600_000;
  const local = new Date(now.getTime() + IST);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - IST);
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export const courierInput = z.object({
  courier_name: z.string().trim().max(60, "The courier name is too long."),
  tracking_number: z.string().trim().max(60, "The tracking number is too long."),
  tracking_url: z.string().trim().max(300, "The tracking link is too long.")
    .pipe(z.union([z.literal(""), z.url({ protocol: /^https?$/, message: "The tracking link must start with https://" })])),
});

/** What a customer gives to see their order. */
export const lookupInput = z.object({
  number: z.string().trim().transform((v) => v.toUpperCase().replace(/^(LI)?[\s-]*/, "LI-")).pipe(z.string().regex(ORDER_NUMBER, "Enter your order number, like LI-7KX4PQ.")),
  phone: z.string().transform(tidyPhone).pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter the 10-digit mobile number used for the order.")),
});

/** Tags typed as a comma-separated line: trimmed, no empties or repeats, at most 10 of 24 letters each. */
export const parseTags = (typed: string) =>
  [...new Set(typed.split(",").map((t) => t.trim().slice(0, 24)).filter(Boolean))].slice(0, 10);
