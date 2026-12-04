"use client";

import { useEffect, useId, useRef, useState } from "react";
import { track, type Item } from "@/lib/track";
import { addItem, OPEN_CART } from "../../cart/store";
import { Icon } from "../../icons";

type Props = {
  sizes: { id: string; size: string; stock: number }[];
  /** false while ordering is switched off: no cart then */
  canOrder: boolean;
  lowStock: number;
  /** wa.me address without a message, or null until the shop has a number */
  whatsapp: string | null;
  message: { name: string; url: string };
  /** what the analytics and ad tags are told */
  item: Item;
  /** the size table, shown in a popup */
  children: React.ReactNode;
};

/** Size choice, stock note, add to cart, size guide popup and the WhatsApp question. */
export function Sizes({ sizes, canOrder, lowStock, whatsapp, message, item, children }: Props) {
  const [size, setSize] = useState("");
  const [notice, setNotice] = useState("");
  const guide = useRef<HTMLDialogElement>(null);
  const label = useId();
  const picked = sizes.find((s) => s.size === size);
  const left = picked?.stock ?? 0;
  const none = sizes.every((s) => s.stock === 0);
  const { id, name, price } = item;
  useEffect(() => track("view", [{ id, name, price }], price), [id, name, price]);
  const text = `Hi, I'm interested in ${message.name}${size ? `, size ${size}` : ""}: ${message.url}`;

  return (
    <div className="buy">
      <fieldset aria-labelledby={label}>
        <div className="size-head">
          <span id={label} className="size-label">Size</span>
          <button type="button" className="link" onClick={() => guide.current?.showModal()}>Size guide</button>
        </div>
        <div className="sizes">
          {sizes.map((s) => (
            <label key={s.size} className="size">
              <input type="radio" name="size" value={s.size} disabled={s.stock === 0}
                checked={size === s.size} onChange={() => { setSize(s.size); setNotice(""); }} />
              <span>{s.size}{s.stock === 0 && <span className="sr-only"> (sold out)</span>}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p role="status" className="stock">
        {none ? "Sold out in every size." : notice || (size && left <= lowStock ? `Only ${left} left` : "")}
      </p>
      {canOrder && !none && (
        <button type="button" className="btn" onClick={() => {
          if (!picked) return setNotice("Choose a size first.");
          if (!addItem(picked.id, picked.stock)) return setNotice("You already have all we can add of this size.");
          setNotice("");
          track("add", [item], item.price);
          window.dispatchEvent(new Event(OPEN_CART));
        }}>
          Add to cart <Icon name="bag" />
        </button>
      )}
      {whatsapp ? (
        <a className={canOrder && !none ? "btn outline" : "btn"} href={`${whatsapp}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">
          Ask on WhatsApp <Icon name="arrow" />
        </a>
      ) : !canOrder && (
        <p className="note">Online ordering is coming soon.</p>
      )}
      <dialog ref={guide} className="sheet" aria-label="Size guide" onClick={(e) => e.target === e.currentTarget && guide.current?.close()}>
        <div>
          <div className="size-head">
            <h2>Size guide</h2>
            <button type="button" className="close" aria-label="Close" onClick={() => guide.current?.close()}><Icon name="plus" /></button>
          </div>
          {children}
        </div>
      </dialog>
    </div>
  );
}
