// Checks on the forms for an order typed in by hand and for a recorded return. No Next imports, so the unit tests can run it.
import { z } from "zod";
import { orderInput } from "./order.ts";

export const MANUAL_LINES = 6;

const paise = (label: string) =>
  z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, `${label} must be a number in rupees, like 80.`).transform((v) => Math.round(Number(v) * 100));
/** Empty stays empty (undefined); anything else must be rupees. */
const maybePaise = (label: string, raw: FormDataEntryValue | null) => {
  const text = String(raw ?? "").trim();
  return text === "" ? { success: true as const, data: undefined } : paise(label).safeParse(text);
};
const first = (r: { success: false; error: z.ZodError }) => r.error.issues[0].message;

export type ManualOrder = {
  customer: z.infer<typeof orderInput>["customer"];
  payment: "cod" | "paid";
  shipping: number;
  lines: { variant_id: string; qty: number; unit_price?: number }[];
};

export function readManualOrder(form: FormData): { ok: true; data: ManualOrder } | { ok: false; error: string } {
  const get = (k: string) => String(form.get(k) ?? "");
  const customer = orderInput.shape.customer.safeParse({
    name: get("name"), phone: get("phone"), email: get("email"), address1: get("address1"), address2: get("address2"),
    city: get("city"), state: get("state"), pincode: get("pincode"), notes: get("notes"),
  });
  if (!customer.success) return { ok: false, error: first(customer) };
  if (get("payment") !== "cod" && get("payment") !== "paid") return { ok: false, error: "Choose how it is paid." };
  const shipping = maybePaise("Shipping", form.get("shipping"));
  if (!shipping.success) return { ok: false, error: first(shipping) };

  // one line per size: a size chosen twice adds up
  const lines = new Map<string, { variant_id: string; qty: number; unit_price?: number }>();
  for (let i = 0; i < MANUAL_LINES; i++) {
    const variant = get(`variant_${i}`);
    if (!variant) continue;
    const id = z.uuid().safeParse(variant);
    const qty = z.coerce.number().int().min(1).max(20).safeParse(get(`qty_${i}`) || 1);
    const price = maybePaise("Price", form.get(`price_${i}`));
    if (!id.success || !qty.success) return { ok: false, error: `Check the quantity on line ${i + 1} (1 to 20).` };
    if (!price.success) return { ok: false, error: first(price) };
    if (price.data === 0) return { ok: false, error: `The price on line ${i + 1} must be more than 0.` };
    const have = lines.get(id.data);
    if (have) have.qty += qty.data;
    else lines.set(id.data, { variant_id: id.data, qty: qty.data, ...(price.data ? { unit_price: price.data } : {}) });
  }
  if (!lines.size) return { ok: false, error: "Add at least one kurti." };
  if ([...lines.values()].some((l) => l.qty > 20)) return { ok: false, error: "That is too many pieces of one size." };
  return { ok: true, data: { customer: customer.data, payment: get("payment") as "cod" | "paid", shipping: shipping.data ?? 0, lines: [...lines.values()] } };
}

export function readReturn(form: FormData, itemIds: string[]) {
  const get = (k: string) => String(form.get(k) ?? "");
  const kind = z.enum(["return", "exchange"]).safeParse(get("kind"));
  if (!kind.success) return { ok: false as const, error: "Choose return or exchange." };
  const reason = z.string().trim().max(300, "The reason is too long (300 letters at most).").safeParse(get("reason"));
  if (!reason.success) return { ok: false as const, error: first(reason) };
  const refund = maybePaise("Refund", form.get("refund"));
  if (!refund.success) return { ok: false as const, error: first(refund) };
  const lines: { item_id: string; qty: number }[] = [];
  for (const id of itemIds) {
    const qty = Number(get(`qty_${id}`) || 0);
    if (!Number.isInteger(qty) || qty < 0 || qty > 20) return { ok: false as const, error: "Check the quantities." };
    if (qty > 0) lines.push({ item_id: id, qty });
  }
  if (!lines.length) return { ok: false as const, error: "Say how many pieces came back." };
  return { ok: true as const, data: { kind: kind.data, reason: reason.data, refund: refund.data ?? 0, restock: form.has("restock"), lines } };
}
