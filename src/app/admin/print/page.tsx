import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { BUSINESS } from "@/lib/business";
import { when } from "@/lib/orders";
import { PrintButton } from "./print-button";

const TYPES = { slip: "Packing slip", invoice: "Invoice" } as const;

/** Packing slips or invoices for one or many orders, one per printed page. Opens in its own tab. */
export default async function Print({ searchParams }: PageProps<"/admin/print">) {
  const q = await searchParams;
  const db = await requireAdmin();
  const type = q.type === "invoice" ? "invoice" : "slip";
  const ids = z.array(z.uuid()).max(100).catch([]).parse([q.ids].flat().filter(Boolean).flatMap((v) => String(v).split(",")));
  const [orders, settings] = await Promise.all([
    db.from("orders").select("order_number, created_at, customer_name, phone, address_line1, address_line2, city, state, pincode, payment_method, payment_status, subtotal, shipping_fee, total, notes, order_items(product_name, size, colour_name, unit_price, qty)")
      .in("id", ids).order("created_at"),
    db.from("settings").select("shop_name, gst_rate").single(),
  ]);
  if (orders.error || settings.error) throw new Error(`Could not load the orders: ${(orders.error ?? settings.error)!.message}`);

  return (
    <main className="print">
      <div className="print-bar">
        <PrintButton />
        <span className="hint">{orders.data.length} {TYPES[type]}{orders.data.length === 1 ? "" : "s"}</span>
      </div>
      {orders.data.map((o) => (
        <article key={o.order_number} className="sheet">
          <header>
            <div><h1>{TYPES[type]}</h1><p>{o.order_number} · {when(o.created_at)}</p></div>
            <div className="seller">
              <b>{settings.data.shop_name}</b>
              <span>{BUSINESS.tradeName}</span><span>{BUSINESS.address}</span>
              {type === "invoice" && <span>GSTIN {BUSINESS.gstin}</span>}
            </div>
          </header>
          <section className="to">
            <b>Ship to</b>
            <address>{[o.customer_name, o.address_line1, o.address_line2, `${o.city}, ${o.state} ${o.pincode}`, `Phone: ${o.phone}`].filter(Boolean).join("\n")}</address>
          </section>
          <table>
            <thead><tr><th>Item</th><th>Size</th><th className="r">Qty</th>{type === "invoice" && <><th className="r">Price</th><th className="r">Amount</th></>}</tr></thead>
            <tbody>
              {o.order_items.map((i, n) => (
                <tr key={n}>
                  <td>{i.product_name}{i.colour_name ? ` · ${i.colour_name}` : ""}</td><td>{i.size}</td><td className="r">{i.qty}</td>
                  {type === "invoice" && <><td className="r">{rupees(i.unit_price)}</td><td className="r">{rupees(i.unit_price * i.qty)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
          {type === "invoice" ? (
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{rupees(o.subtotal)}</dd></div>
              <div><dt>Shipping</dt><dd>{o.shipping_fee ? rupees(o.shipping_fee) : "Free"}</dd></div>
              <div className="grand"><dt>Total (inclusive of all taxes)</dt><dd>{rupees(o.total)}</dd></div>
              {type === "invoice" && settings.data.gst_rate > 0 && (
                <div><dt>Includes GST at {settings.data.gst_rate}%</dt><dd>{rupees(Math.round(o.total - o.total / (1 + settings.data.gst_rate / 100)))}</dd></div>
              )}
              <div><dt>Payment</dt><dd>{o.payment_method === "cod" ? (o.payment_status === "cod_collected" ? "Cash on delivery, collected" : "Cash on delivery") : "Paid online"}</dd></div>
            </dl>
          ) : (
            o.payment_method === "cod" && o.payment_status !== "cod_collected" && <p className="cash">Collect {rupees(o.total)} in cash on delivery.</p>
          )}
          {o.notes && <p className="note-line">Customer’s note: {o.notes}</p>}
        </article>
      ))}
      {orders.data.length === 0 && <p className="hint">Nothing to print.</p>}
    </main>
  );
}
