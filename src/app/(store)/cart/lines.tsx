"use client";

import Image from "next/image";
import Link from "next/link";
import { MAX_QTY, priceCart, rupees, type CartVariant, type Rules } from "@/lib/cart";
import { setQty } from "./store";

export type CartData = { variants: Record<string, CartVariant>; rules: Rules };
type Priced = ReturnType<typeof priceCart>;

export function Lines({ cart, onNavigate }: { cart: Priced; onNavigate?: () => void }) {
  return (
    <ul className="lines">
      {cart.lines.map(({ variantId, qty, variant: v, note }) => (
        <li key={variantId}>
          <span className="tile">
            {v?.photo && <Image src={v.photo} alt="" fill sizes="72px" />}
          </span>
          <div>
            {v ? (
              <>
                <Link href={`/product/${v.slug}`} onClick={onNavigate}>{v.name}</Link>
                <p>{[`Size ${v.size}`, v.colour].filter(Boolean).join(" · ")}</p>
                <p className="price">{rupees(v.price * qty)}</p>
              </>
            ) : (
              <p>A kurti that is no longer in the shop</p>
            )}
            {note && <p role="alert" className="warn">{note}</p>}
            <div className="qty">
              {v && v.stock > 0 && (
                <>
                  <button type="button" aria-label={`One fewer of ${v.name}`} disabled={qty <= 1}
                    // a quantity above the stock drops straight to what there is
                    onClick={() => setQty(variantId, Math.min(qty - 1, v.stock))}>−</button>
                  <span aria-label={`Quantity ${qty}`}>{qty}</span>
                  <button type="button" aria-label={`One more of ${v.name}`} disabled={qty >= Math.min(v.stock, MAX_QTY)}
                    onClick={() => setQty(variantId, qty + 1)}>+</button>
                </>
              )}
              <button type="button" className="link" onClick={() => setQty(variantId, 0)}>
                Remove<span className="sr-only"> {v?.name}</span>
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Totals({ cart }: { cart: Priced }) {
  return (
    <dl className="totals">
      <div><dt>Subtotal</dt><dd>{rupees(cart.subtotal)}</dd></div>
      <div><dt>Shipping</dt><dd>{cart.shipping ? rupees(cart.shipping) : "Free"}</dd></div>
      <div className="grand"><dt>Total</dt><dd>{rupees(cart.total)}</dd></div>
    </dl>
  );
}
