// The Customers page's groups and sorts. No server imports, so the unit tests can run it.

/** key, label, and the rule the list applies (by orders placed, or by how long since the last one). */
export const SEGMENTS = [
  ["all", "All"],
  ["repeat", "Repeat: 2 or more orders"],
  ["new", "One order"],
  ["lapsed", "Not ordered for 90 days"],
] as const;
export type SegmentKey = (typeof SEGMENTS)[number][0];
export const segmentKey = (v: unknown): SegmentKey => SEGMENTS.find((s) => s[0] === v)?.[0] ?? "all";

export const SORTS = [["recent", "Latest order", "last_order"], ["spent", "Most spent", "spent"], ["orders", "Most orders", "orders"]] as const;
export const sortOf = (v: unknown) => SORTS.find((s) => s[0] === v) ?? SORTS[0];

/** An Indian mobile number, as stored with orders. */
export const isPhone = (v: string) => /^[6-9]\d{9}$/.test(v);

/** What was typed in the search box: #word looks up a tag, digits a phone number, anything else a name. */
export function customerSearch(typed: string): { tag: string } | { phone: string } | { name: string } | null {
  const q = typed.trim();
  if (!q) return null;
  if (q.startsWith("#")) return q.length > 1 ? { tag: q.slice(1).trim().slice(0, 24) } : null;
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 3 && digits.length === q.replace(/[\s+-]/g, "").length) return { phone: digits.slice(-10) };
  return { name: q.slice(0, 60).replace(/[%_,()]/g, "") };
}
