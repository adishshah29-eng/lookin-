"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { readManualOrder, readReturn } from "@/lib/manual";
import { canCancel, canSetPayment, courierInput, nextSteps, parseTags, type PaymentStatus, type Status } from "@/lib/orders";
import type { ActionState } from "../../action-form";

type Db = Awaited<ReturnType<typeof requireAdmin>>;
const ok = { error: "" };
const uuid = (value: unknown) => z.uuid().parse(value);
const CHANGED = { error: "This order was just changed. Reload the page and try again." };
const failed = (message: string) => ({ error: `Could not save: ${message}` });

/** One line on the order's timeline. A failure to write it never stops the change it describes. */
const log = async (db: Db, orderId: string, message: string) => { await db.from("order_events").insert({ order_id: orderId, message }); };

const readOrder = (db: Db, id: string) => db.from("orders").select("status, payment_status").eq("id", uuid(id)).single();

/** Puts back the stock an order took. Each item is claimed first, so it can only be returned once. */
async function restock(db: Db, orderId: string) {
  const items = await db.from("order_items").select("id, variant_id, qty").eq("order_id", orderId).eq("stock_deducted", true);
  if (items.error) return false;
  let all = true;
  for (const item of items.data) {
    const claimed = await db.from("order_items").update({ stock_deducted: false }).eq("id", item.id).eq("stock_deducted", true).select("id");
    if (claimed.error) { all = false; continue; }
    // nothing claimed: already returned. No variant: the size was removed since.
    if (!claimed.data.length || !item.variant_id) continue;
    let returned = false;
    // written only if the stock hasn't moved in between, so a sale made meanwhile isn't undone
    for (let attempt = 0; attempt < 3 && !returned; attempt++) {
      const now = await db.from("product_variants").select("stock").eq("id", item.variant_id).maybeSingle();
      if (now.error) break;
      if (!now.data) { returned = true; break; }
      const write = await db.from("product_variants").update({ stock: now.data.stock + item.qty })
        .eq("id", item.variant_id).eq("stock", now.data.stock).select("id");
      returned = !write.error && write.data.length > 0;
    }
    if (!returned) {
      await db.from("order_items").update({ stock_deducted: true }).eq("id", item.id);
      all = false;
    }
  }
  return all;
}

export async function changeStatus(id: string, to: Status, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  const from = order.data.status as Status;
  if (to === "cancelled" ? !canCancel(from) : !nextSteps(from).includes(to)) return CHANGED;
  const payment: PaymentStatus = order.data.payment_status;
  // cancelling decides about money and stock, so it must be about the order as the owner saw it
  if (to === "cancelled" && form.get("seen") !== `${from} ${payment}`) {
    refresh();
    return { error: "This order was just changed. Check it again before cancelling." };
  }

  let courier = {};
  if (to === "shipped") {
    const parsed = courierInput.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    courier = parsed.data;
  }
  let update = db.from("orders").update({ status: to, ...courier }).eq("id", id).eq("status", from);
  if (to === "cancelled") update = update.eq("payment_status", payment);
  const result = await update.select("id");
  if (result.error) return failed(result.error.message);
  if (!result.data.length) return CHANGED;
  const courierName = "courier_name" in courier && courier.courier_name ? ` with ${courier.courier_name}` : "";
  await log(db, id, to === "shipped" ? `Marked shipped${courierName}` : `Marked ${to}`);

  if (to === "cancelled" && form.has("restock")) {
    const returned = await restock(db, id);
    if (returned) await log(db, id, "Stock returned to the shop");
    updateTag("shop");
    if (!returned) return { error: "The order is cancelled, but not all stock went back. Check the stock on those products." };
  }
  refresh();
  return ok;
}

/** For a cancelled order whose stock is still out: not ticked at the time, or the return didn't finish. */
export async function returnStock(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  if (order.data.status !== "cancelled") return CHANGED;
  const returned = await restock(db, id);
  if (returned) await log(db, id, "Stock returned to the shop");
  updateTag("shop");
  if (!returned) return { error: "Not all stock went back. Try again, or check the stock on those products." };
  refresh();
  return ok;
}

export async function saveCourier(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const parsed = courierInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const result = await db.from("orders").update(parsed.data).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  await log(db, id, "Courier details saved");
  refresh();
  return ok;
}

export async function setPayment(id: string, to: "cod_collected" | "refunded"): Promise<ActionState> {
  const db = await requireAdmin();
  const order = await readOrder(db, id);
  if (order.error) return failed(order.error.message);
  const from = order.data.payment_status as PaymentStatus;
  if (!canSetPayment(to, order.data.status as Status, from)) return CHANGED;
  const result = await db.from("orders").update({ payment_status: to }).eq("id", id).eq("payment_status", from).select("id");
  if (result.error) return failed(result.error.message);
  if (!result.data.length) return CHANGED;
  await log(db, id, to === "refunded" ? "Marked refunded" : "Cash collected");
  refresh();
  return ok;
}

export async function saveNotes(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const notes = z.string().max(1000).safeParse(form.get("admin_notes"));
  if (!notes.success) return { error: "The note is too long (1000 letters at most)." };
  const result = await db.from("orders").update({ admin_notes: notes.data }).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  refresh();
  return ok;
}

export async function clearAttention(id: string): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("orders").update({ needs_attention: null }).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  await log(db, id, "Marked as dealt with");
  refresh();
  return ok;
}

export async function saveTags(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const result = await db.from("orders").update({ tags: parseTags(String(form.get("tags") ?? "")) }).eq("id", uuid(id));
  if (result.error) return failed(result.error.message);
  refresh();
  return ok;
}

/** Each bulk step moves orders from one status only; orders in any other status are left alone. */
async function bulk(form: FormData, from: Status, to: Status) {
  const db = await requireAdmin();
  const ids = z.array(z.uuid()).max(100).parse(form.getAll("ids"));
  if (!ids.length) return;
  const moved = await db.from("orders").update({ status: to }).in("id", ids).eq("status", from).select("id");
  if (moved.error) throw new Error(`Could not save: ${moved.error.message}`);
  if (moved.data.length) await db.from("order_events").insert(moved.data.map((o) => ({ order_id: o.id, message: `Marked ${to}` })));
  refresh();
}
export const bulkPacked = async (form: FormData) => bulk(form, "placed", "packed");
export const bulkDelivered = async (form: FormData) => bulk(form, "shipped", "delivered");

/** An order typed in by hand. The database takes the stock and makes the order in one step, or refuses. */
export async function createManualOrder(_: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const read = readManualOrder(form);
  if (!read.ok) return { error: read.error };
  const { customer: c, payment, shipping, lines } = read.data;
  const made = await db.rpc("create_manual_order", {
    p_customer_name: c.name, p_phone: c.phone, p_address_line1: c.address1, p_address_line2: c.address2, p_city: c.city,
    p_state: c.state, p_pincode: c.pincode, p_notes: c.notes, p_payment: payment, p_shipping: shipping, p_lines: lines,
  });
  if (made.error) {
    const stock = made.error.message.match(/out_of_stock: (.*)/);
    return { error: stock ? `Not enough stock: ${stock[1]}. Lower the quantity or restock it first.` : failed(made.error.message).error };
  }
  updateTag("shop"); // the stock changed
  redirect(`/admin/orders/${made.data}`);
}

/** A return or exchange on a delivered order. Stock and the returned counts change in the database together. */
export async function recordReturn(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const db = await requireAdmin();
  const items = await db.from("order_items").select("id").eq("order_id", uuid(id));
  if (items.error) return failed(items.error.message);
  const read = readReturn(form, items.data.map((i) => i.id));
  if (!read.ok) return { error: read.error };
  const { kind, reason, refund, restock, lines } = read.data;
  const done = await db.rpc("record_return", { p_order_id: id, p_kind: kind, p_reason: reason, p_refund: refund, p_restock: restock, p_lines: lines });
  if (done.error) {
    const m = done.error.message;
    return { error: m.includes("too many") ? "More pieces than were bought (or already returned)."
      : m.includes("refund too large") ? "The refund is more than what is left to refund on this order."
      : m.includes("not delivered") ? CHANGED.error : failed(m).error };
  }
  if (restock) updateTag("shop");
  refresh();
  return ok;
}
