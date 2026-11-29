"use client";

import { useEffect, useRef } from "react";
import { Icon } from "../icons";
import type { CartData } from "./lines";
import { OPEN_CART, useCart } from "./store";
import { CartView } from "./view";

/** The bag in the menu, and the drawer it opens. Adding to the cart opens it too. */
export function CartButton({ data }: { data: CartData }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const count = useCart().reduce((sum, i) => sum + i.qty, 0);
  const close = () => drawer.current?.close();

  useEffect(() => {
    const open = () => drawer.current?.showModal();
    window.addEventListener(OPEN_CART, open);
    return () => window.removeEventListener(OPEN_CART, open);
  }, []);

  return (
    <>
      <button type="button" className="bag" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
        onClick={() => drawer.current?.showModal()}>
        <Icon name="bag" />
        <b aria-hidden="true">{count}</b>
      </button>
      <dialog ref={drawer} className="drawer" aria-label="Your cart" onClick={(e) => e.target === e.currentTarget && close()}>
        <div>
          <div className="size-head">
            <h2>Your cart</h2>
            <button type="button" className="close" aria-label="Close cart" onClick={close}><Icon name="plus" /></button>
          </div>
          <CartView data={data} onNavigate={close} />
        </div>
      </dialog>
    </>
  );
}
