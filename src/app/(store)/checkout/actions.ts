"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { priceCart, type CartVariant } from "@/lib/cart";
import { mergeItems, orderInput, paymentProof, signedBy } from "@/lib/order";
import { createRazorpayOrder, ordersOpen, rateLimit, razorpayKeys, sendOrderAlert, serviceDb } from "@/lib/server";

export type Placed = { orderNumber: string; total: number; method: "online" | "cod" };
export type Payment = { keyId: string; razorpayOrderId: string; amount: number; orderNumber: string; name: string; phone: string; email: string };
export type PlaceResult = { error: string } | { placed: Placed } | { pay: Payment };

const TRY_AGAIN = { error: "Something went wrong on our side. Please try again in a minute." };

const ORDERS_PER_PHONE_PER_HOUR = 5;
const COD_PER_VISITOR_PER_HOUR = 3;
// shortcut: generous for a few orders a month; raise it before a big sale or launch post
const COD_PER_DAY = 25;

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
  const sizes = await db.from("product_variants").select("id, product_id, size, stock").in("id", items.map((i) => i.variantId));
  if (sizes.error) return TRY_AGAIN;
  const [products, settings] = await Promise.all([
    db.from("products")
      .select("id, name, slug, colour_name, price, cod_available, is_active, product_images(storage_path, position)")
      .in("id", [...new Set(sizes.data.map((s) => s.product_id))]),
    db.from("settings").select("shipping_fee, free_shipping_threshold, cod_enabled").single(),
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
  });
  if (cart.problem || cart.total !== expectedTotal) {
    updateTag("shop"); // so the page shows today's stock and prices
    return { error: cart.problem || "A price or the shipping fee has changed. Check the new total and try again." };
  }
  if (paymentMethod === "cod" && cart.codBlock) return { error: cart.codBlock };
  // cash orders take stock with no payment, so fake ones could empty the shop: few per visitor, few per day in all
  if (paymentMethod === "cod" && ((await rateLimit("cod", COD_PER_VISITOR_PER_HOUR, 60)) || (await rateLimit("cod", COD_PER_DAY, 1440, "shop")))) {
    return { error: "Cash on delivery isn’t available right now. Please pay online, or try again later." };
  }

  const lastHour = await db.from("orders").select("id").eq("phone", customer.phone)
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
  if (lastHour.error) return TRY_AGAIN;
  if (lastHour.data.length >= ORDERS_PER_PHONE_PER_HOUR) {
    return { error: "Several orders were just placed with this number. Please try again in an hour." };
  }

  const order = await db.from("orders").insert({
    customer_name: customer.name, phone: customer.phone, email: customer.email || null,
    address_line1: customer.address1, address_line2: customer.address2, city: customer.city,
    state: customer.state, pincode: customer.pincode, notes: customer.notes,
    payment_method: paymentMethod, subtotal: cart.subtotal, shipping_fee: cart.shipping, total: cart.total,
  }).select("id, order_number").single();
  if (order.error) return TRY_AGAIN;
  const { id, order_number: orderNumber } = order.data;
  // an order that couldn't be completed is removed, so it can't be mistaken for a real one
  const abandon = async () => {
    await db.from("orders").delete().eq("id", id);
    return TRY_AGAIN;
  };

  const saved = await db.from("order_items").insert(
    cart.lines.map((l) => ({
      order_id: id, product_id: l.variant!.productId, variant_id: l.variantId, product_name: l.variant!.name,
      size: l.variant!.size, colour_name: l.variant!.colour, image_path: l.variant!.photo, unit_price: l.variant!.price, qty: l.qty,
    })),
  );
  if (saved.error) return abandon();

  if (paymentMethod === "cod") {
    const confirmed = await db.rpc("confirm_order", { p_order_id: id });
    if (confirmed.error) return abandon();
    updateTag("shop"); // stock went down
    after(() => sendOrderAlert(id));
    return { placed: { orderNumber, total: cart.total, method: "cod" } };
  }

  try {
    const razorpayOrderId = await createRazorpayOrder(cart.total, orderNumber);
    const linked = await db.from("orders").update({ razorpay_order_id: razorpayOrderId }).eq("id", id);
    if (linked.error) return abandon();
    return {
      pay: { keyId: razorpayKeys()!.id, razorpayOrderId, amount: cart.total, orderNumber, name: customer.name, phone: customer.phone, email: customer.email },
    };
  } catch (error) {
    console.error(error);
    return abandon();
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
  const db = serviceDb();
  const order = await db.from("orders").select("id, order_number, total").eq("razorpay_order_id", proof.razorpay_order_id).single();
  if (order.error) return unsure;
  // false here just means the webhook got there first
  const confirmed = await db.rpc("confirm_order", { p_order_id: order.data.id, p_payment_id: proof.razorpay_payment_id });
  if (confirmed.error) return unsure;
  updateTag("shop");
  if (confirmed.data === true) after(() => sendOrderAlert(order.data.id));
  return { placed: { orderNumber: order.data.order_number, total: order.data.total, method: "online" } };
}
