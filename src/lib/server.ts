// Ordering on the server: the database with full rights, Razorpay and the owner's alert. Never import in a client component.
import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { rupees } from "./cart";
import { siteUrl } from "./shop";

/** Orders are only taken when this is switched on (CHECKOUT_OPEN=yes). Until then the shop has no cart. */
export const ordersOpen = () => process.env.CHECKOUT_OPEN === "yes";

/**
 * True once `who` (this visitor's IP unless named) has made `max` tries at `what` within `minutes`.
 * Counted in the database, so the limit holds however many servers answer.
 */
export async function rateLimit(what: string, max: number, minutes = 10, who?: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  // a keyed hash: the IP itself is never stored
  const id = who ?? createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(ip).digest("hex").slice(0, 32);
  const { data, error } = await serviceDb().rpc("hit_limit", { p_key: `${what}:${id}`, p_max: max, p_window: `${minutes} minutes` });
  // a database hiccup must not stop real customers
  if (error) console.error("rate limit not checked", error.message);
  return data === true;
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

/** Emails the owner about a confirmed order, if alerts are on. Never throws: an order must not fail over an email. */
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
    const text = [
      `New order ${o.order_number}`,
      "",
      ...o.order_items.map((i) => `${i.qty} × ${i.product_name}, size ${i.size}`),
      "",
      `Total: ${rupees(o.total)} (${o.payment_method === "cod" ? "cash on delivery" : "paid online"})`,
      ...(o.needs_attention ? [`Needs attention: ${o.needs_attention}`] : []),
      `${siteUrl}/admin`,
    ].join("\n");
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      // shortcut: Resend's test sender only reaches the Resend account's own address; set a domain sender once there is a domain
      body: JSON.stringify({ from: "Look In <onboarding@resend.dev>", to: settings.data.alert_email, subject: `New order ${o.order_number}`, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!sent.ok) console.error(`Order alert not sent (${sent.status})`);
  } catch (error) {
    console.error("Order alert not sent", error);
  }
}
