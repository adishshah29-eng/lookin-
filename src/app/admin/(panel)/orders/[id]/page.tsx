import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { pageDb } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { whatsappLink } from "@/lib/catalogue";
import {
  ATTENTION_LABEL, canCancel, canSetPayment, customerMessage, nextSteps, when,
  type PaymentStatus, type Status,
} from "@/lib/orders";
import { photoSrc } from "@/lib/shop";
import { ActionForm } from "../../../action-form";
import { PageHead } from "../../page-head";
import { changeStatus, clearAttention, recordReturn, returnStock, saveCourier, saveNotes, saveTags, setPayment } from "../actions";
import { DeliveryBadge, PaymentBadge } from "../row";
import { Copy } from "./copy";

type Courier = { courier_name: string; tracking_number: string; tracking_url: string };
type Item = { id: string; product_name: string; size: string; colour_name: string; image_path: string | null; unit_price: number; qty: number; stock_deducted: boolean; returned_qty: number };

function CourierFields({ order }: { order: Courier }) {
  return (
    <>
      <label className="field">Courier<input name="courier_name" defaultValue={order.courier_name} maxLength={60} /></label>
      <label className="field">Tracking number<input name="tracking_number" defaultValue={order.tracking_number} maxLength={60} /></label>
      <label className="field">Tracking link (optional)<input name="tracking_url" type="url" defaultValue={order.tracking_url} maxLength={300} placeholder="https://" /></label>
    </>
  );
}

/** One order, laid out as Shopify does: items and payment on the left; notes, customer and address on the right. */
export default async function Order({ params }: PageProps<"/admin/orders/[id]">) {
  const db = await pageDb();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ data: o, error }, settings, events, returns] = await Promise.all([
    db.from("orders").select("*, order_items(id, product_name, size, colour_name, image_path, unit_price, qty, stock_deducted, returned_qty)").eq("id", id).maybeSingle(),
    db.from("settings").select("shop_name").single(),
    db.from("order_events").select("id, message, created_at").eq("order_id", id).order("created_at", { ascending: false }),
    db.from("order_returns").select("id, kind, reason, refund_amount, restocked, created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (error || settings.error || events.error || returns.error) throw new Error(`Could not load the order: ${(error ?? settings.error ?? events.error ?? returns.error)!.message}`);
  if (!o) notFound();

  const status = o.status as Status;
  const payment = o.payment_status as PaymentStatus;
  const items = o.order_items as Item[];
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const address = [o.customer_name, o.address_line1, o.address_line2, `${o.city}, ${o.state} ${o.pincode}`, `Phone: ${o.phone}`].filter(Boolean).join("\n");
  const chat = whatsappLink(o.phone, customerMessage({ ...o, status }, settings.data.shop_name));

  return (
    <>
      <PageHead title={o.order_number} back={["/admin/orders", "Orders"]}
        badges={<><PaymentBadge status={payment} /><DeliveryBadge status={status} /></>}
        sub={`${when(o.created_at)} · ${o.payment_method === "cod" ? "Cash on delivery" : "Paid online"}`}
        actions={<><Link href={`/admin/print?ids=${id}&type=slip`} target="_blank" className="ghost">Packing slip</Link><Link href={`/admin/print?ids=${id}&type=invoice`} target="_blank" className="ghost">Invoice</Link></>} />

      <div className="layout">
        <div>
          {o.needs_attention && (
            <section className="banner">
              <p>{ATTENTION_LABEL[o.needs_attention] ?? o.needs_attention}</p>
              <ActionForm action={clearAttention.bind(null, id)}><button className="ghost">I have dealt with it</button></ActionForm>
            </section>
          )}

          <section className="card grid gap-3">
            <div className="card-head"><DeliveryBadge status={status} /><span className="hint">{count} {count === 1 ? "item" : "items"}</span></div>
            <ul className="grid gap-3">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  <span className="thumb big">{i.image_path ? <Image src={photoSrc(i.image_path)} alt="" fill sizes="48px" /> : "No photo"}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block font-[550]">{i.product_name}</b>
                    <span className="hint block">{[`Size ${i.size}`, i.colour_name, i.returned_qty ? `${i.returned_qty} returned` : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="hint tabular-nums">{rupees(i.unit_price)} × {i.qty}</span>
                  <span className="w-20 text-right tabular-nums">{rupees(i.unit_price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="grid gap-3 border-t border-[#e3e3e3] pt-3">
              {status === "pending_payment" && <p className="hint">The payment hasn’t arrived, so this isn’t an order yet. It moves on by itself if it is paid.</p>}
              {nextSteps(status).length === 0 && status !== "pending_payment" && <p className="hint">Nothing more to do on the delivery.</p>}
              {nextSteps(status).includes("shipped") && (
                // open once the order is packed
                <details open={status === "packed"}>
                  <summary className="check">Ship it: add the courier</summary>
                  <ActionForm action={changeStatus.bind(null, id, "shipped")} className="grid gap-3 pt-2">
                    <CourierFields order={o} />
                    <button className="button justify-self-end">Mark shipped</button>
                  </ActionForm>
                </details>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {chat && <a href={chat} target="_blank" rel="noopener" className="ghost">Message on WhatsApp</a>}
                {nextSteps(status).includes("packed") && (
                  <ActionForm action={changeStatus.bind(null, id, "packed")}><button className="button">Mark packed</button></ActionForm>
                )}
                {nextSteps(status).includes("delivered") && (
                  <ActionForm action={changeStatus.bind(null, id, "delivered")}><button className="button">Mark delivered</button></ActionForm>
                )}
              </div>
            </div>
          </section>

          <section className="card grid gap-3">
            <div className="card-head"><PaymentBadge status={payment} /></div>
            <div className="sums">
              <div><span>Subtotal <span className="hint">· {count} {count === 1 ? "item" : "items"}</span></span><span>{rupees(o.subtotal)}</span></div>
              <div><span>Shipping</span><span>{o.shipping_fee ? rupees(o.shipping_fee) : "Free"}</span></div>
              <div className="total"><span>Total</span><span>{rupees(o.total)}</span></div>
            </div>
            {o.razorpay_payment_id && (
              <p className="hint">
                Razorpay payment{" "}
                <a className="plain" target="_blank" rel="noopener" href={`https://dashboard.razorpay.com/app/payments/${encodeURIComponent(o.razorpay_payment_id)}`}>{o.razorpay_payment_id}</a>
              </p>
            )}
            {(canSetPayment("cod_collected", status, payment) || canSetPayment("refunded", status, payment)) && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#e3e3e3] pt-3">
                {canSetPayment("refunded", status, payment) && (
                  <ActionForm action={setPayment.bind(null, id, "refunded")} confirm="Mark this order as refunded? This only records it: send the money back in Razorpay or by hand.">
                    <button className="ghost">Mark refunded</button>
                  </ActionForm>
                )}
                {canSetPayment("cod_collected", status, payment) && (
                  <ActionForm action={setPayment.bind(null, id, "cod_collected")}><button className="button">Cash collected</button></ActionForm>
                )}
              </div>
            )}
          </section>

          {(status === "shipped" || status === "delivered") && (
            <section className="card grid gap-3">
              <h2>Courier</h2>
              {/* the key re-reads the stored values after a save */}
              <ActionForm key={`${o.courier_name}|${o.tracking_number}|${o.tracking_url}`} action={saveCourier.bind(null, id)} className="grid gap-3">
                <CourierFields order={o} />
                <button className="ghost justify-self-end">Save courier details</button>
              </ActionForm>
            </section>
          )}

          {status === "cancelled" && items.some((i) => i.stock_deducted) && (
            <section className="card grid gap-3">
              <p>The stock for this order is still taken off the shop.</p>
              <ActionForm action={returnStock.bind(null, id)} confirm="Add these items back to the shop’s stock?">
                <button className="ghost">Return stock to the shop</button>
              </ActionForm>
            </section>
          )}

          {canCancel(status) && (
            <details className="card">
              <summary className="check">Cancel this order</summary>
              <ActionForm action={changeStatus.bind(null, id, "cancelled")} className="grid gap-3 pt-2"
                confirm={`Cancel ${o.order_number}? This can’t be undone.`}>
                <input type="hidden" name="seen" value={`${status} ${payment}`} readOnly />
                {items.some((i) => i.stock_deducted) && (
                  <label className="check"><input type="checkbox" name="restock" defaultChecked />Restock items</label>
                )}
                {(payment === "paid" || payment === "cod_collected") && <p className="error">The customer has paid. Refund them, then mark the order refunded.</p>}
                <button className="ghost justify-self-start">Cancel order</button>
              </ActionForm>
            </details>
          )}

          {(returns.data.length > 0 || status === "delivered") && (
            <section className="card grid gap-3">
              <h2>Returns and exchanges</h2>
              {returns.data.map((r) => (
                <p key={r.id} className="hint">
                  <b className="font-[550] capitalize text-[#303030]">{r.kind}</b> · {when(r.created_at)}
                  {r.refund_amount > 0 && ` · refund ${rupees(r.refund_amount)} to give back`}{r.restocked && " · back in stock"}{r.reason && ` · ${r.reason}`}
                </p>
              ))}
              {status === "delivered" && items.some((i) => i.qty > i.returned_qty) && (
                <details>
                  <summary className="check">Record a return or exchange</summary>
                  <ActionForm action={recordReturn.bind(null, id)} className="grid gap-3 pt-2">
                    {items.filter((i) => i.qty > i.returned_qty).map((i) => (
                      <label key={i.id} className="flex items-center gap-3">
                        <input name={`qty_${i.id}`} type="number" min={0} max={i.qty - i.returned_qty} defaultValue={0} aria-label={`Pieces of ${i.product_name} size ${i.size} that came back`} className="!w-16" />
                        <span>{i.product_name} · {i.size} <span className="hint">(up to {i.qty - i.returned_qty})</span></span>
                      </label>
                    ))}
                    <label className="field">What is it
                      <select name="kind" defaultValue="return"><option value="return">Return</option><option value="exchange">Exchange (place the new order separately)</option></select>
                    </label>
                    <label className="field">Reason<input name="reason" maxLength={300} /></label>
                    <label className="field">Refund to give back (₹)<input name="refund" inputMode="decimal" placeholder="0" /></label>
                    <label className="check"><input type="checkbox" name="restock" defaultChecked />Put the pieces back in stock</label>
                    <p className="hint">This records the return. Sending the money back is still done in Razorpay or by hand, then use “Mark refunded” above.</p>
                    <button className="ghost justify-self-start">Record</button>
                  </ActionForm>
                </details>
              )}
            </section>
          )}

          <section className="card grid gap-3">
            <h2>Timeline</h2>
            <ol className="timeline">
              {events.data.map((e) => <li key={e.id}><span>{e.message}</span><span className="hint">{when(e.created_at)}</span></li>)}
              <li><span>Order placed</span><span className="hint">{when(o.created_at)}</span></li>
            </ol>
          </section>
        </div>

        <div>
          <section className="card grid gap-2">
            <h2>Notes</h2>
            <ActionForm key={o.admin_notes} action={saveNotes.bind(null, id)} className="grid gap-2">
              <textarea name="admin_notes" rows={3} defaultValue={o.admin_notes} maxLength={1000} aria-label="Your notes (the customer never sees these)" placeholder="Only you see these" />
              <button className="ghost justify-self-end">Save note</button>
            </ActionForm>
          </section>

          <section className="card grid gap-2">
            <h2>Tags</h2>
            <ActionForm key={o.tags.join(",")} action={saveTags.bind(null, id)} className="grid gap-2">
              <input name="tags" defaultValue={o.tags.join(", ")} maxLength={300} aria-label="Tags, separated by commas" placeholder="gift, repeat customer" />
              <button className="ghost justify-self-end">Save tags</button>
            </ActionForm>
          </section>

          <section className="card grid gap-3">
            <div className="grid gap-1">
              <h2>Customer</h2>
              <p>{o.customer_name}</p>
              <a href={`tel:+91${o.phone}`} className="plain">Call {o.phone}</a>
              {o.email && <p className="hint">{o.email}</p>}
            </div>
            {o.notes && <p className="rounded-lg bg-[#f7f7f7] p-3"><b className="font-[550]">Customer’s note:</b> {o.notes}</p>}
            <div className="grid gap-1 border-t border-[#e3e3e3] pt-3">
              <h2>Shipping address</h2>
              <address className="whitespace-pre-line not-italic">{address}</address>
              <Copy text={address} label="Copy address" />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
