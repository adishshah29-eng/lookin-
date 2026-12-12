"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { priceCart, type CartVariant } from "@/lib/cart";
import { mergeItems, orderInput, paymentProof, signedBy } from "@/lib/order";
import { createRazorpayOrder, hashed, ordersOpen, rateLimit, razorpayKeys, recordPayment, sendOrderAlert, serviceDb, visitorId } from "@/lib/server";

export type Placed = { orderNumber: string; total: number; method: "online" | "cod" };
export type Payment = { keyId: string; razorpayOrderId: string; amount: number; orderNumber: string; name: string; phone: string; email: string };
export type PlaceResult = { error: string } | { placed: Placed } | { pay: Payment };

const TRY_AGAIN = { error: "Something went wrong on our side. Please try again in a minute." };
const STILL_GOING = { error: "Your order is still going through. Please wait a minute, then try again." };
const TOO_MANY_FOR_PHONE = { error: "Several orders were just placed with this number. Please try again in an hour." };
const NO_COD = { error: "Cash on delivery isn’t available right now. Please pay online, or try again later." };

const ORDERS_PER_PHONE_PER_HOUR = 5;
// unpaid orders cost nothing to make, so these are counted per visitor and number, never against the customer alone
const ATTEMPTS_PER_VISITOR_AND_PHONE_PER_HOUR = 10;
const COD_PER_VISITOR_PER_HOUR = 3;
// shortcut: generous for a few orders a month; raise it before a big sale or launch post
const COD_PER_DAY = 25;
/** an unfinished order older than this was interrupted, and is made again */
const STALE_MS = 60_000;

/** Creates an order from the cart. Prices, stock and rules all come from the database, never from the browser. */
export async function placeOrder(input: unknown): Promise<PlaceResult> {
  if (!ordersOpen()) return { error: "Online ordering isn’t open yet." };
  if (await rateLimit("order", 20)) return { error: "Too many tries. Please wait a few minutes." };

  const parsed = orderInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { customer, paymentMethod, expectedTotal } = parsed.data;
  if (paymentMethod === "online" && !razorpayKeys()) return { error: "Online payment isn’t available yet." };

  const db = serviceDb();
  const items = mergeItems(parsed.data.items);
  const pay = (razorpayOrderId: string, orderNumber: string, amount: number): PlaceResult => ({
    pay: { keyId: razorpayKeys()!.id, razorpayOrderId, amount, orderNumber, name: customer.name, phone: customer.phone, email: customer.email },
  });

  // the same attempt sent again (a lost answer, a closed payment window) finds the order already made
  let id = parsed.data.attempt;
  let unpaid: { razorpayOrderId: string; orderNumber: string } | null = null;
  if (id) {
    const earlier = await db.from("orders")
      .select("order_number, phone, payment_method, total, status, razorpay_order_id, created_at, order_items(variant_id, qty)")
      .eq("id", id).maybeSingle();
    if (earlier.error) return TRY_AGAIN;
    const o = earlier.data;
    if (o) {
      const same = o.phone === customer.phone && o.payment_method === paymentMethod && o.total === expectedTotal &&
        o.order_items.length === items.length &&
        items.every((i) => o.order_items.some((x) => x.variant_id === i.variantId && x.qty === i.qty));
      if (o.status !== "pending_payment" && o.status !== "cancelled" && same) {
        return { placed: { orderNumber: o.order_number, total: o.total, method: paymentMethod } };
      }
      if (o.status === "pending_payment" && same && o.razorpay_order_id) {
        unpaid = { razorpayOrderId: o.razorpay_order_id, orderNumber: o.order_number };
      } else if (o.status === "pending_payment" && same) {
        if (Date.now() - Date.parse(o.created_at) < STALE_MS) return STILL_GOING;
        const cleared = await db.from("orders").delete().eq("id", id).eq("status", "pending_payment");
        if (cleared.error) return TRY_AGAIN;
      } else id = undefined; // a different order after all: it gets its own id
    }
  }
  const sizes = await db.from("product_variants").select("id, product_id, size, stock").in("id", items.map((i) => i.variantId));
  if (sizes.error) return TRY_AGAIN;
  const [products, settings] = await Promise.all([
    db.from("products")
      .select("id, name, slug, colour_name, price, cod_available, is_active, product_images(storage_path, position)")
      .in("id", [...new Set(sizes.data.map((s) => s.product_id))]),
    db.from("settings").select("shipping_fee, free_shipping_threshold, cod_enabled, state_fees").single(),
  ]);
  if (products.error || settings.error) return TRY_AGAIN;

  const variants: Record<string, CartVariant> = {};
  for (const s of sizes.data) {
    const p = products.data.find((x) => x.id === s.product_id);
    if (!p?.is_active) continue;
    const photo = [...p.product_images].sort((a, b) => a.position - b.position)[0];
    variants[s.id] = {
      productId: p.id, name: p.name, slug: p.slug, size: s.size, colour: p.colour_name,
      stock: s.stock, price: p.price, cod: p.cod_available, photo: photo?.storage_path ?? null,
    };
  }
  const cart = priceCart(items, variants, {
    shippingFee: settings.data.shipping_fee,
    freeShippingThreshold: settings.data.free_shipping_threshold,
    codEnabled: settings.data.cod_enabled,
    stateFees: settings.data.state_fees as Record<string, number>,
  }, customer.state);
  if (cart.problem || cart.total !== expectedTotal) {
    updateTag("shop"); // so the page shows today's stock and prices
    return { error: cart.problem || "A price or the shipping fee has changed. Check the new total and try again." };
  }
  if (paymentMethod === "cod" && cart.codBlock) return { error: cart.codBlock };
  // still unpaid and nothing has changed: pay the same Razorpay order, which can only be paid once
  if (unpaid) return pay(unpaid.razorpayOrderId, unpaid.orderNumber, cart.total);

  const phone = hashed(customer.phone);
  if (await rateLimit("order-phone", ATTEMPTS_PER_VISITOR_AND_PHONE_PER_HOUR, 60, { who: hashed(`${await visitorId()}:${phone}`) })) {
    return TOO_MANY_FOR_PHONE;
  }
  // cash orders take stock with no payment, so fake ones could empty the shop: few per visitor, few per day in all
  if (paymentMethod === "cod" && (await rateLimit("cod", COD_PER_VISITOR_PER_HOUR, 60, { strict: true }))) return NO_COD;

  const lastHour = await db.from("orders").select("id").eq("phone", customer.phone).neq("status", "pending_payment")
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (lastHour.error) return TRY_AGAIN;
  if (lastHour.data.length >= ORDERS_PER_PHONE_PER_HOUR) return TOO_MANY_FOR_PHONE;
  if (paymentMethod === "cod") {
    // counted in one step, so orders arriving together can't all slip under the limit
    if (await rateLimit("cod-phone", ORDERS_PER_PHONE_PER_HOUR, 60, { who: phone, strict: true })) return TOO_MANY_FOR_PHONE;
    // last, so only an order that is about to be made uses up the shop's allowance
    if (await rateLimit("cod", COD_PER_DAY, 1440, { who: "shop", strict: true })) return NO_COD;
  }

  const order = await db.from("orders").insert({
    ...(id && { id }),
    customer_name: customer.name, phone: customer.phone, email: customer.email || null,
    address_line1: customer.address1, address_line2: customer.address2, city: customer.city,
    state: customer.state, pincode: customer.pincode, notes: customer.notes,
    payment_method: paymentMethod, subtotal: cart.subtotal, shipping_fee: cart.shipping, total: cart.total,
  }).select("id, order_number").single();
  // 23505: the same attempt is being saved this very moment
  if (order.error) return order.error.code === "23505" && id ? STILL_GOING : TRY_AGAIN;
  const { id: orderId, order_number: orderNumber } = order.data;
  // An order that couldn't be completed is removed, so it can't be mistaken for a real one.
  // Only while unpaid: false means there was nothing to remove, as it was confirmed after all.
  const abandon = async () => {
    const removed = await db.from("orders").delete().eq("id", orderId).eq("status", "pending_payment").select("id");
    return removed.error !== null || removed.data.length > 0;
  };
  const giveUp = async () => {
    await abandon();
    return TRY_AGAIN;
  };

  const saved = await db.from("order_items").insert(
    cart.lines.map((l) => ({
      order_id: orderId, product_id: l.variant!.productId, variant_id: l.variantId, product_name: l.variant!.name,
      size: l.variant!.size, colour_name: l.variant!.colour, image_path: l.variant!.photo, unit_price: l.variant!.price, qty: l.qty,
    })),
  );
  if (saved.error) return giveUp();

  if (paymentMethod === "cod") {
    const confirmed = await db.rpc("confirm_order", { p_order_id: orderId });
    // the confirmation can succeed and only its answer get lost, so a failure isn't taken at its word
    if (confirmed.error && (await abandon())) {
      if (!confirmed.error.message.includes("out_of_stock")) return TRY_AGAIN;
      updateTag("shop");
      return { error: "Sorry, someone has just bought the last piece. Check your cart and try again." };
    }
    updateTag("shop"); // stock went down
    after(() => sendOrderAlert(orderId));
    return { placed: { orderNumber, total: cart.total, method: "cod" } };
  }

  try {
    const razorpayOrderId = await createRazorpayOrder(cart.total, orderNumber);
    const linked = await db.from("orders").update({ razorpay_order_id: razorpayOrderId }).eq("id", orderId);
    if (linked.error) return giveUp();
    return pay(razorpayOrderId, orderNumber, cart.total);
  } catch (error) {
    console.error(error);
    return giveUp();
  }
}

/** Called by the browser after Razorpay reports success. The signature proves the payment is real. */
export async function confirmPayment(input: unknown): Promise<{ error: string } | { placed: Placed }> {
  const unsure = {
    error: "Your payment went through but we couldn’t confirm it here. Please don’t pay again; contact the shop with your payment ID.",
  };
  const parsed = paymentProof.safeParse(input);
  const keys = razorpayKeys();
  if (!parsed.success || !keys) return unsure;
  const proof = parsed.data;
  if (!signedBy(keys.secret, `${proof.razorpay_order_id}|${proof.razorpay_payment_id}`, proof.razorpay_signature)) {
    return { error: "This payment could not be verified." };
  }
  const order = await serviceDb().from("orders").select("id, order_number, total").eq("razorpay_order_id", proof.razorpay_order_id).single();
  if (order.error) return unsure;
  const { id, order_number: orderNumber, total } = order.data;
  const recorded = await recordPayment(id, proof.razorpay_payment_id);
  if (recorded.error !== null) return unsure;
  updateTag("shop");
  if (recorded.alert) after(() => sendOrderAlert(id));
  if (recorded.cancelled) {
    return { error: "Your payment arrived, but this order had already been cancelled. Please don’t pay again; contact the shop about a refund." };
  }
  return { placed: { orderNumber, total, method: "online" } };
}
