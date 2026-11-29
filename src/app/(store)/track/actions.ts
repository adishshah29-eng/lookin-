"use server";

import type { PaymentStatus, Status } from "@/lib/orders";
import { lookupInput } from "@/lib/orders";
import { hashed, overLimit, rateLimit, serviceDb, visitorId } from "@/lib/server";
import { photoSrc } from "@/lib/shop";

/** Only what the customer may see: no internal notes, flags or payment ids. */
export type CustomerOrder = {
  number: string; status: Status; payment: PaymentStatus; method: "online" | "cod"; createdAt: string;
  subtotal: number; shipping: number; total: number;
  courier: string; tracking: string; trackingUrl: string; address: string[];
  items: { name: string; size: string; colour: string; qty: number; price: number; photo: string | null }[];
};
export type LookupState = { error: string; order?: CustomerOrder };

const NOT_FOUND = { error: "No order matches that order number and mobile number." };

const TOO_MANY = { error: "Too many tries. Please try again later, or message the shop." };
// wrong guesses for one phone number in a day: from one visitor, and from everyone together
const MISSES_PER_VISITOR = 15;
const MISSES_PER_PHONE = 100;

/** Both must match, so nobody can look up orders by guessing numbers. */
export async function lookupOrder(_: LookupState, form: FormData): Promise<LookupState> {
  if (await rateLimit("lookup", 20)) return { error: "Too many tries. Please wait a few minutes." };
  const parsed = lookupInput.safeParse({ number: form.get("number"), phone: form.get("phone") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // someone who knows a customer's number could otherwise try order numbers until one matches.
  // Only wrong guesses count, mostly against whoever makes them, so a stranger can't lock a customer out.
  const phone = hashed(parsed.data.phone);
  const mine = hashed(`${await visitorId()}:${phone}`);
  if ((await overLimit("lookup-miss", MISSES_PER_VISITOR, 1440, mine)) || (await overLimit("lookup-miss-phone", MISSES_PER_PHONE, 1440, phone))) {
    return TOO_MANY;
  }

  const { data: o, error } = await serviceDb()
    .from("orders")
    .select("order_number, status, payment_status, payment_method, created_at, subtotal, shipping_fee, total, courier_name, tracking_number, tracking_url, customer_name, address_line1, address_line2, city, state, pincode, order_items(product_name, size, colour_name, qty, unit_price, image_path)")
    .eq("order_number", parsed.data.number)
    .eq("phone", parsed.data.phone)
    .maybeSingle();
  if (error) return { error: "Something went wrong on our side. Please try again in a minute." };
  if (!o) {
    await rateLimit("lookup-miss", MISSES_PER_VISITOR, 1440, { who: mine });
    await rateLimit("lookup-miss-phone", MISSES_PER_PHONE, 1440, { who: phone });
    return NOT_FOUND;
  }

  return {
    error: "",
    order: {
      number: o.order_number, status: o.status, payment: o.payment_status, method: o.payment_method, createdAt: o.created_at,
      subtotal: o.subtotal, shipping: o.shipping_fee, total: o.total,
      courier: o.courier_name, tracking: o.tracking_number,
      // only ever a web link, whatever was stored
      trackingUrl: /^https?:\/\//i.test(o.tracking_url) ? o.tracking_url : "",
      address: [o.customer_name, o.address_line1, o.address_line2, `${o.city}, ${o.state} ${o.pincode}`].filter(Boolean),
      items: o.order_items.map((i) => ({
        name: i.product_name, size: i.size, colour: i.colour_name, qty: i.qty, price: i.unit_price,
        photo: i.image_path ? photoSrc(i.image_path) : null,
      })),
    },
  };
}
