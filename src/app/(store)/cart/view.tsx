"use client";

import Link from "next/link";
import { priceCart } from "@/lib/cart";
import { Icon } from "../icons";
import { Lines, Totals, type CartData } from "./lines";
import { useCart, useInBrowser } from "./store";

/** The cart, as shown on its page (items beside a summary) and in the side drawer (one column). */
export function CartView({ data, onNavigate }: { data: CartData; onNavigate?: () => void }) {
  const items = useCart();
  const ready = useInBrowser();
  if (!ready) return <p role="status" className="note">Loading your cart…</p>;

  if (!items.length) {
    return (
      <div className="empty-cart">
        <p className="note">Your cart is empty.</p>
        <Link href="/shop" className="btn" onClick={onNavigate}>See all kurtis <Icon name="arrow" /></Link>
      </div>
    );
  }
  const cart = priceCart(items, data.variants, data.rules);
  return (
    <div className="cart-view">
      <Lines cart={cart} onNavigate={onNavigate} />
      <div className="cart-sum">
        <Totals cart={cart} />
        {cart.problem ? (
          <p className="warn">Fix the items marked above to check out.</p>
        ) : (
          <Link href="/checkout" className="btn wide-btn" onClick={onNavigate}>Checkout <Icon name="arrow" /></Link>
        )}
        <Link href="/shop" className="keep" onClick={onNavigate}>Keep shopping</Link>
      </div>
    </div>
  );
}
