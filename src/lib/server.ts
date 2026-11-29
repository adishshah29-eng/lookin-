// Ordering on the server: the database with full rights, Razorpay and the owner's alert. Never import in a client component.
import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { rupees } from "./cart";
import { clientIp } from "./order";
import { ATTENTION_LABEL } from "./orders";
import { siteUrl } from "./shop";

/** Orders are only taken when this is switched on (CHECKOUT_OPEN=yes). Until then the shop has no cart. */
export const ordersOpen = () => process.env.CHECKOUT_OPEN === "yes";

/** A keyed hash, so an IP or phone number is never stored among the limit counts. */
export const hashed = (value: string) =>
  createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(value).digest("hex").slice(0, 32);

/** Who is asking, by IP. Vercel sets this header itself; behind another host, check it adds or replaces it. */
export const visitorId = async () => hashed(clientIp((await headers()).get("x-forwarded-for")));

type Limit = {
  /** defaults to the visitor; pass hashed() for anything personal */
  who?: string;
  /** refuse when the count can't be checked, for limits that protect stock */
  strict?: boolean;
};

/**
 * True once `who` has made `max` tries at `what` within `minutes`, otherwise counts this try.
 * Counted in the database, so the limit holds however many servers answer.
 */
export async function rateLimit(what: string, max: number, minutes = 10, { who, strict = false }: Limit = {}) {
  const key = `${what}:${who ?? (await visitorId())}`;
  const { data, error } = await serviceDb().rpc("hit_limit", { p_key: key, p_max: max, p_window: `${minutes} minutes` });
  // otherwise a database hiccup must not stop real customers
  if (error) console.error("rate limit not checked", error.message);
  return error ? strict : data === true;
}

/** True when `max` tries are already counted. Counts nothing, for limits that only failures add to. */
export async function overLimit(what: string, max: number, minutes: number, who: string) {
  const { data, error } = await serviceDb().from("rate_hits").select("key").eq("key", `${what}:${who}`)
    .gte("at", new Date(Date.now() - minutes * 60_000).toISOString()).limit(max);
  if (error) console.error("rate limit not checked", error.message);
  return (data?.length ?? 0) >= max;
}

/** Bypasses Row Level Security: orders can't be read or written any other way. */
export const serviceDb = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

/** Online payment is offered only once both keys are filled in. */
export function razorpayKeys() {
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? { id, secret } : null;
}

export async function createRazorpayOrder(amount: number, receipt: string): Promise<string> {
  const keys = razorpayKeys();
  if (!keys) throw new Error("Razorpay keys are missing");
  const response = await fetch(`${process.env.RAZORPAY_API_URL || "https://api.razorpay.com"}/v1/orders`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${keys.id}:${keys.secret}`).toString("base64")}`,
    },
    body: JSON.stringify({ amount, currency: "INR", receipt }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.id !== "string") throw new Error(`Razorpay refused the order (${response.status})`);
  return body.id;
}

/**
 * Records a captured payment on its order. Safe to call twice: the browser and the webhook both do.
 * `alert` says the owner should be told: a new order, or a payment they must look into.
 */
export async function recordPayment(orderId: string, paymentId: string) {
  const db = serviceDb();
  const read = () => db.from("orders").select("status, payment_status, razorpay_payment_id, needs_attention").eq("id", orderId).single();
  const before = await read();
  if (before.error) return { error: before.error.message };
  // false here means it was already confirmed, or the order was cancelled
  const confirmed = await db.rpc("confirm_order", { p_order_id: orderId, p_payment_id: paymentId });
  if (confirmed.error) return { error: confirmed.error.message };
  if (confirmed.data === true) return { error: null, confirmed: true, cancelled: false, alert: true };
  const after = await read();
  if (after.error) return { error: after.error.message };
  const o = after.data;
  let alert = before.data.payment_status === "pending" && o.needs_attention === "paid_after_cancel";
  // a different payment for an order that already has one: the customer has probably paid twice
  if (o.razorpay_payment_id && o.razorpay_payment_id !== paymentId && o.needs_attention !== "duplicate_payment") {
    console.error(`Second payment ${paymentId} for order ${orderId}, already paid by ${o.razorpay_payment_id}`);
    const flagged = await db.from("orders").update({ needs_attention: "duplicate_payment" }).eq("id", orderId);
    if (flagged.error) return { error: flagged.error.message };
    alert = true;
  }
  return { error: null, confirmed: false, cancelled: o.status === "cancelled", alert };
}

/** Emails the owner about an order, if alerts are on. Never throws: an order must not fail over an email. */
export async function sendOrderAlert(orderId: string) {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) return;
    const db = serviceDb();
    const [settings, order] = await Promise.all([
      db.from("private_settings").select("order_alerts_enabled, alert_email").single(),
      db.from("orders").select("order_number, total, payment_method, needs_attention, order_items(product_name, size, qty)").eq("id", orderId).single(),
    ]);
    if (!settings.data?.order_alerts_enabled || !order.data) return;
    const o = order.data;
    const subject = o.needs_attention ? `Order ${o.order_number} needs attention` : `New order ${o.order_number}`;
    const text = [
      subject,
      "",
      ...o.order_items.map((i) => `${i.qty} × ${i.product_name}, size ${i.size}`),
      "",
      `Total: ${rupees(o.total)} (${o.payment_method === "cod" ? "cash on delivery" : "paid online"})`,
      ...(o.needs_attention ? [ATTENTION_LABEL[o.needs_attention] ?? o.needs_attention] : []),
      `${siteUrl}/admin`,
    ].join("\n");
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      // shortcut: Resend's test sender only reaches the Resend account's own address; set a domain sender once there is a domain
      body: JSON.stringify({ from: "Look In <onboarding@resend.dev>", to: settings.data.alert_email, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!sent.ok) console.error(`Order alert not sent (${sent.status})`);
  } catch (error) {
    console.error("Order alert not sent", error);
  }
}
