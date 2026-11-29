"use client";

// The cart lives in this browser only (localStorage). The server checks everything again at checkout.
import { useSyncExternalStore } from "react";
import { MAX_LINES, MAX_QTY, type CartItem } from "@/lib/cart";

const KEY = "lookin-cart";
const CHANGED = "lookin-cart-changed";
export const OPEN_CART = "lookin-cart-open";

const EMPTY: CartItem[] = [];
let cache = { raw: "", items: EMPTY };
// kept in memory too, for browsers that refuse storage
let memory = "";

function stored() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return memory;
  }
}

function read(): CartItem[] {
  const raw = stored();
  if (raw === cache.raw) return cache.items;
  let items = EMPTY;
  try {
    const list: unknown = JSON.parse(raw);
    if (Array.isArray(list)) {
      items = list
        .filter((i): i is CartItem => typeof i?.variantId === "string" && Number.isInteger(i.qty) && i.qty > 0)
        .slice(0, MAX_LINES);
    }
  } catch {
    // an unreadable cart counts as empty
  }
  cache = { raw, items };
  return items;
}

function write(items: CartItem[]) {
  memory = JSON.stringify(items);
  try {
    localStorage.setItem(KEY, memory);
  } catch {
    // private mode or full storage: the cart lasts until the page closes
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);

/** False while the server's page is shown, before the browser's own cart can be read. */
export const useInBrowser = () => useSyncExternalStore(subscribe, () => true, () => false);

/** Zero removes the line. */
export function setQty(variantId: string, qty: number) {
  write(read().flatMap((i) => (i.variantId !== variantId ? [i] : qty > 0 ? [{ variantId, qty }] : [])));
}

/** Adds one. Returns false when no more can be added. */
export function addItem(variantId: string, stock: number) {
  const items = read();
  const have = items.find((i) => i.variantId === variantId);
  if (have) {
    if (have.qty >= Math.min(stock, MAX_QTY)) return false;
    setQty(variantId, have.qty + 1);
    return true;
  }
  if (stock < 1 || items.length >= MAX_LINES) return false;
  write([...items, { variantId, qty: 1 }]);
  return true;
}

export const clearCart = () => write([]);
