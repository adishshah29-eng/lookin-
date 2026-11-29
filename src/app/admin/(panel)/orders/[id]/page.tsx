import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { whatsappLink } from "@/lib/catalogue";
import {
  ATTENTION_LABEL, canCancel, canSetPayment, customerMessage, nextSteps, PAYMENT_LABEL, STATUS_LABEL, when,
  type PaymentStatus, type Status,
} from "@/lib/orders";
import { photoSrc } from "@/lib/shop";
import { ActionForm } from "../../../action-form";
import { changeStatus, clearAttention, saveCourier, saveNotes, setPayment } from "../actions";
import { Copy } from "./copy";

type Courier = { courier_name: string; tracking_number: string; tracking_url: string };

function CourierFields({ order }: { order: Courier }) {
  return (
    <>
      <label className="field">Courier<input name="courier_name" defaultValue={order.courier_name} maxLength={60} /></label>
      <label className="field">Tracking number<input name="tracking_number" defaultValue={order.tracking_number} maxLength={60} /></label>
      <label className="field">Tracking link (optional)<input name="tracking_url" type="url" defaultValue={order.tracking_url} maxLength={300} placeholder="https://" /></label>
    </>
  );
}

export default async function Order({ params }: PageProps<"/admin/orders/[id]">) {
  const db = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ data: o, error }, settings] = await Promise.all([
    db.from("orders").select("*, order_items(id, product_name, size, colour_name, image_path, unit_price, qty, stock_deducted)").eq("id", id).maybeSingle(),
    db.from("settings").select("shop_name").single(),
  ]);
  if (error || settings.error) throw new Error(`Could not load the order: ${(error ?? settings.error)!.message}`);
  if (!o) notFound();

  const status = o.status as Status;
  const payment = o.payment_status as PaymentStatus;
  const address = [o.customer_name, o.address_line1, o.address_line2, `${o.city}, ${o.state} ${o.pincode}`, `Phone: ${o.phone}`].filter(Boolean).join("\n");
  const chat = whatsappLink(o.phone, customerMessage({ ...o, status }, settings.data.shop_name));

  return (
    <div className="grid gap-4">
      <Link href="/admin/orders" className="hint flex min-h-11 items-center justify-self-start">← Orders</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>{o.order_number}</h1>
        <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>
      </div>
      <p className="hint">{when(o.created_at)}</p>

      {o.needs_attention && (
        <section className="card grid gap-2 border-2 border-[#9c1c1c]">
          <p className="error">{ATTENTION_LABEL[o.needs_attention] ?? o.needs_attention}</p>
          <ActionForm action={clearAttention.bind(null, id)}><button className="ghost">I have dealt with it</button></ActionForm>
        </section>
      )}

      <section className="card grid gap-3">
        <h2>Next step</h2>
        {status === "pending_payment" && <p className="hint">The payment hasn’t arrived, so this isn’t an order yet. It moves on by itself if it is paid.</p>}
        {nextSteps(status).includes("packed") && (
          <ActionForm action={changeStatus.bind(null, id, "packed")}><button className="button w-full">Mark packed</button></ActionForm>
        )}
        {nextSteps(status).includes("shipped") && (
          // open once the order is packed
          <details open={status === "packed"}>
            <summary className="check">Ship it</summary>
            <ActionForm action={changeStatus.bind(null, id, "shipped")} className="grid gap-3 pt-2">
              <CourierFields order={o} />
              <button className="button">Mark shipped</button>
            </ActionForm>
          </details>
        )}
        {nextSteps(status).includes("delivered") && (
          <ActionForm action={changeStatus.bind(null, id, "delivered")}><button className="button w-full">Mark delivered</button></ActionForm>
        )}
        {nextSteps(status).length === 0 && status !== "pending_payment" && <p className="hint">Nothing more to do on the delivery.</p>}
        {chat && <a href={chat} target="_blank" rel="noopener" className="ghost">Message the customer on WhatsApp</a>}
      </section>

      <section className="card grid gap-3">
        <h2>Items</h2>
        <ul className="grid gap-3">
          {o.order_items.map((i: { id: string; product_name: string; size: string; colour_name: string; image_path: string | null; unit_price: number; qty: number }) => (
            <li key={i.id} className="flex items-center gap-3">
              <span className="thumb">{i.image_path ? <Image src={photoSrc(i.image_path)} alt="" fill sizes="64px" /> : "No photo"}</span>
              <span className="min-w-0 flex-1">
                <b className="block">{i.product_name}</b>
                <span className="hint block">{[`Size ${i.size}`, i.colour_name, `${i.qty} × ${rupees(i.unit_price)}`].filter(Boolean).join(" · ")}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">Subtotal {rupees(o.subtotal)} · Shipping {rupees(o.shipping_fee)}</p>
        <p><b>Total {rupees(o.total)}</b></p>
      </section>

      <section className="card grid gap-2">
        <h2>Deliver to</h2>
        <address className="whitespace-pre-line not-italic">{address}</address>
        {o.email && <p className="hint">{o.email}</p>}
        {o.notes && <p><b>Customer’s note:</b> {o.notes}</p>}
        <Copy text={address} label="Copy address" />
        <a href={`tel:+91${o.phone}`} className="ghost justify-self-start">Call {o.phone}</a>
      </section>

      <section className="card grid gap-3">
        <h2>Payment</h2>
        <p>{PAYMENT_LABEL[payment]}</p>
        {o.razorpay_payment_id && (
          <p className="hint">
            Razorpay payment{" "}
            <a className="underline" target="_blank" rel="noopener" href={`https://dashboard.razorpay.com/app/payments/${encodeURIComponent(o.razorpay_payment_id)}`}>{o.razorpay_payment_id}</a>
          </p>
        )}
        {canSetPayment("cod_collected", status, payment) && (
          <ActionForm action={setPayment.bind(null, id, "cod_collected")}><button className="button w-full">Cash collected</button></ActionForm>
        )}
        {canSetPayment("refunded", status, payment) && (
          <ActionForm action={setPayment.bind(null, id, "refunded")} confirm="Mark this order as refunded? This only records it: send the money back in Razorpay or by hand.">
            <button className="ghost">Mark refunded</button>
          </ActionForm>
        )}
      </section>

      {(status === "shipped" || status === "delivered") && (
        <section className="card grid gap-3">
          <h2>Courier</h2>
          {/* the key re-reads the stored values after a save */}
          <ActionForm key={`${o.courier_name}|${o.tracking_number}|${o.tracking_url}`} action={saveCourier.bind(null, id)} className="grid gap-3">
            <CourierFields order={o} />
            <button className="ghost">Save courier details</button>
          </ActionForm>
        </section>
      )}

      <section className="card grid gap-3">
        <h2>Your notes</h2>
        <ActionForm key={o.admin_notes} action={saveNotes.bind(null, id)} className="grid gap-3">
          <textarea name="admin_notes" rows={3} defaultValue={o.admin_notes} maxLength={1000} aria-label="Your notes (the customer never sees these)" />
          <p className="hint">Only you see these.</p>
          <button className="ghost">Save note</button>
        </ActionForm>
      </section>

      {canCancel(status) && (
        <details className="card">
          <summary className="check">Cancel this order</summary>
          <ActionForm action={changeStatus.bind(null, id, "cancelled")} className="grid gap-3 pt-2"
            confirm={`Cancel ${o.order_number}? This can’t be undone.`}>
            {o.order_items.some((i: { stock_deducted: boolean }) => i.stock_deducted) && (
              <label className="check"><input type="checkbox" name="restock" defaultChecked />Restock items</label>
            )}
            {(payment === "paid" || payment === "cod_collected") && <p className="error">The customer has paid. Refund them, then mark the order refunded.</p>}
            <button className="ghost">Cancel order</button>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
