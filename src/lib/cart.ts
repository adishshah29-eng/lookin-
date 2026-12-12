// Cart rules shared by the browser (a preview) and the server (the real check). No imports.

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export const MAX_QTY = 10;
export const MAX_LINES = 20;
/** A cash order holds stock without any payment, so one can only hold a few pieces. */
export const MAX_COD_PIECES = 4;

/** What the browser keeps: which size of which kurti, and how many. */
export type CartItem = { variantId: string; qty: number };

/** What the shop knows about one size of one kurti. */
export type CartVariant = {
  productId: string; name: string; slug: string; size: string; colour: string;
  stock: number; price: number; cod: boolean; photo: string | null;
};

export type Rules = {
  shippingFee: number; freeShippingThreshold: number | null; codEnabled: boolean;
  /** a different fee (paise) for some states, by name; every other state pays shippingFee */
  stateFees?: Record<string, number>;
};

export type Line = CartItem & { variant: CartVariant | undefined; note: string };

export const shippingFor = (subtotal: number, rules: Rules, state = "") =>
  rules.freeShippingThreshold !== null && subtotal >= rules.freeShippingThreshold ? 0
    : rules.stateFees && Object.hasOwn(rules.stateFees, state) ? rules.stateFees[state] : rules.shippingFee;

/**
 * Prices a cart from what the shop knows. `problem` is why it can't be ordered as it stands;
 * `codBlock` is why it can't be paid on delivery. Both are empty when all is well.
 */
export function priceCart(items: CartItem[], variants: Record<string, CartVariant>, rules: Rules, state = "") {
  const lines: Line[] = items.map((item) => {
    const variant = Object.hasOwn(variants, item.variantId) ? variants[item.variantId] : undefined;
    const note = !variant || variant.stock === 0 ? "No longer available. Remove it to continue."
      : item.qty > variant.stock ? `Only ${variant.stock} left. Lower the quantity to continue.`
      : "";
    return { ...item, variant, note };
  });
  const available = lines.filter((l) => l.variant && l.variant.stock > 0);
  const subtotal = available.reduce((sum, l) => sum + l.variant!.price * l.qty, 0);
  const shipping = subtotal ? shippingFor(subtotal, rules, state) : 0;
  const bad = lines.find((l) => l.note);
  const noCod = available.find((l) => !l.variant!.cod);
  const pieces = available.reduce((sum, l) => sum + l.qty, 0);
  return {
    lines,
    subtotal,
    shipping,
    total: subtotal + shipping,
    problem: !lines.length ? "Your cart is empty."
      : bad ? `${bad.variant ? `${bad.variant.name}, size ${bad.variant.size}` : "A kurti in your cart"}: ${bad.note}`
      : "",
    codBlock: !rules.codEnabled ? "Cash on delivery is not available right now."
      : noCod ? `Cash on delivery is not available for “${noCod.variant!.name}”.`
      : pieces > MAX_COD_PIECES ? `Cash on delivery is for up to ${MAX_COD_PIECES} pieces. Pay online for more.`
      : "",
  };
}

export const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
] as const;
