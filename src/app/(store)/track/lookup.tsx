"use client";

import Image from "next/image";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useSyncExternalStore } from "react";
import { rupees } from "@/lib/cart";
import { TIMELINE, when } from "@/lib/orders";
import { Icon } from "../icons";
import { lookupOrder, type CustomerOrder, type LookupState } from "./actions";

/** Where checkout leaves the phone number, in this browser tab only, so the order can open by itself. */
export const phoneKey = (orderNumber: string) => `lookin-order-${orderNumber}`;

const stored = (key: string) => {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};
const never = () => () => {};

async function look(previous: LookupState, form: FormData): Promise<LookupState> {
  try {
    return await lookupOrder(previous, form);
  } catch (e) {
    unstable_rethrow(e);
    return { error: "That did not go through. Check your connection and try again." };
  }
}

type Props = { orderNumber?: string; whatsapp: string | null };

/** Next keeps a page's state while another is shown: each new visit starts with an empty form. */
export function Lookup(props: Props) {
  return <Search key={useRouter().bfcacheId} {...props} />;
}

function Search({ orderNumber = "", whatsapp }: Props) {
  const [state, action, busy] = useActionState(look, { error: "" });
  const phone = useSyncExternalStore(never, () => (orderNumber ? stored(phoneKey(orderNumber)) : ""), () => "");
  const asked = useRef("");

  // straight from checkout: no need to type the number again
  useEffect(() => {
    if (!phone || asked.current === orderNumber) return;
    asked.current = orderNumber;
    const form = new FormData();
    form.set("number", orderNumber);
    form.set("phone", phone);
    startTransition(() => action(form));
  }, [phone, orderNumber, action]);

  return (
    <>
      {!state.order && (
        <form
          className="lookup"
          action={action}
          // sent by hand, so what was typed stays if something is wrong
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => action(data));
          }}
        >
          <label>Order number<input name="number" defaultValue={orderNumber} placeholder="LI-7KX4PQ" required maxLength={20} autoCapitalize="characters" /></label>
          <label key={phone}>Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" defaultValue={phone} required maxLength={18} /></label>
          {state.error && <p role="alert" className="warn">{state.error}</p>}
          <button className="btn" disabled={busy}>{busy ? "Looking…" : "Show my order"}</button>
        </form>
      )}
      {state.order && <OrderView order={state.order} whatsapp={whatsapp} fresh={Boolean(phone)} phone={phone} />}
    </>
  );
}

const PAYMENT: Record<CustomerOrder["payment"], string> = {
  pending: "Payment not received", paid: "Paid online", cod_pending: "Cash on delivery", cod_collected: "Cash on delivery, paid", refunded: "Refunded",
};

function OrderView({ order: o, whatsapp, fresh, phone }: { order: CustomerOrder; whatsapp: string | null; fresh: boolean; phone: string }) {
  const step = TIMELINE.findIndex(([status]) => status === o.status);
  const ask = whatsapp && `${whatsapp}?text=${encodeURIComponent(`Hi, I have a question about my order ${o.number}.`)}`;
  const save = `https://wa.me/${phone ? `91${phone}` : ""}?text=${encodeURIComponent(`My Look In order number is ${o.number}.`)}`;

  return (
    <div className="placed" role="status">
      <h2>
        {o.status === "pending_payment" ? "Payment not received" : o.status === "cancelled" ? "Order cancelled"
          : fresh && o.status === "placed" ? "Order placed" : "Your order"}
      </h2>
      <p className="number">{o.number}</p>
      <p className="note">{when(o.createdAt)}</p>
      {o.status === "pending_payment" && (
        <p>We haven’t received the payment for this order, so it isn’t placed. If money left your account, please contact the shop.</p>
      )}

      {step >= 0 && (
        <ol className="timeline">
          {TIMELINE.map(([status, label], i) => (
            <li key={status} data-done={i <= step || undefined} aria-current={i === step ? "step" : undefined}>{label}</li>
          ))}
        </ol>
      )}
      {(o.courier || o.tracking || o.trackingUrl) && (
        <p>
          {[o.courier, o.tracking && `Tracking number ${o.tracking}`].filter(Boolean).join(" · ")}
          {o.trackingUrl && <> <a className="link" href={o.trackingUrl} target="_blank" rel="noopener noreferrer">Track the parcel</a></>}
        </p>
      )}

      <ul className="lines">
        {o.items.map((i) => (
          <li key={`${i.name}-${i.size}`}>
            <span className="tile">{i.photo && <Image src={i.photo} alt="" fill sizes="72px" />}</span>
            <div>
              <b>{i.name}</b>
              <p>{[`Size ${i.size}`, i.colour, `Quantity ${i.qty}`].filter(Boolean).join(" · ")}</p>
              <p className="price">{rupees(i.price * i.qty)}</p>
            </div>
          </li>
        ))}
      </ul>
      <dl className="totals">
        <div><dt>Subtotal</dt><dd>{rupees(o.subtotal)}</dd></div>
        <div><dt>Shipping</dt><dd>{o.shipping ? rupees(o.shipping) : "Free"}</dd></div>
        <div className="grand"><dt>Total</dt><dd>{rupees(o.total)}</dd></div>
      </dl>
      <p>{PAYMENT[o.payment]}</p>
      <div className="to">
        <h3>Delivering to</h3>
        <address>{o.address.map((line) => <div key={line}>{line}</div>)}</address>
      </div>
      {fresh && <p className="note">Please save your order number. You need it to check on your order.</p>}
      <div className="buttons more">
        {fresh && o.status !== "pending_payment" && <a className="btn outline" href={save} target="_blank" rel="noopener">Save it to my WhatsApp</a>}
        {ask && <a className="btn" href={ask} target="_blank" rel="noopener">Ask the shop <Icon name="arrow" /></a>}
      </div>
    </div>
  );
}
