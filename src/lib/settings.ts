// Checks what the admin's settings form sends. No server imports, so the unit tests can run it.
import { z } from "zod";
import { STATES } from "./cart.ts";
import { sizeChart } from "./product.ts";

const text = (label: string, max: number) => z.string().trim().max(max, `${label} is too long (${max} letters at most).`);
const money = (label: string) =>
  z.string().trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, `${label} must be a number in rupees, like 80.`)
    .transform((v) => Math.round(Number(v) * 100));
const phone = (label: string) =>
  z.string().trim().regex(/^(\+?[\d\s-]{10,16})?$/, `${label} must be a phone number.`);
const link = (label: string) =>
  text(label, 200).pipe(z.union([z.literal(""), z.url({ protocol: /^https$/, message: `${label} must start with https://` })]));
/** Lines like "Kerala = 120": a different shipping fee for that state. Returns paise by state name. */
export function parseStateFees(text: string): { fees: Record<string, number> } | { error: string } {
  const fees: Record<string, number> = {};
  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(.+?)\s*[=:]\s*(\d{1,6}(?:\.\d{1,2})?)$/);
    const state = m && STATES.find((s) => s.toLowerCase() === m[1].toLowerCase());
    if (!m || !state) return { error: `“${line}” isn’t right. Write a state, then =, then the fee in rupees, like Kerala = 120.` };
    if (Object.hasOwn(fees, state)) return { error: `${state} is listed twice.` };
    fees[state] = Math.round(Number(m[2]) * 100);
  }
  return { fees };
}

const tick = z.string().optional().transform(Boolean);

const settings = z.object({
  shop_name: text("Shop name", 60).min(1, "Enter the shop name."),
  whatsapp_number: phone("WhatsApp number"),
  contact_phone: phone("Contact phone"),
  contact_email: text("Contact email", 120).pipe(z.union([z.literal(""), z.email("The contact email doesn’t look right.")])),
  shop_address: text("Shop address", 300),
  instagram_url: link("Instagram link"),
  announcement_text: text("Announcement", 120),
  service_1: text("Service line 1", 60), service_2: text("Service line 2", 60),
  service_3: text("Service line 3", 60), service_4: text("Service line 4", 60),
  shipping_fee: money("Shipping fee"),
  // empty means: shipping is never free
  free_shipping_threshold: z.union([
    z.literal("").transform(() => null),
    money("Free shipping from").refine((v) => v > 0, "Free shipping from must be more than 0, or empty."),
  ]),
  state_fees: z.string().max(2000, "The state fees are too long.").transform((v, ctx) => {
    const r = parseStateFees(v);
    if ("error" in r) { ctx.addIssue({ code: "custom", message: r.error }); return z.NEVER; }
    return r.fees;
  }),
  gst_rate: z.string().trim().regex(/^\d{1,2}$/, "GST rate must be a whole number from 0 to 28.").transform(Number).refine((n) => n <= 28, "GST rate must be a whole number from 0 to 28."),
  exchange_policy: text("Exchange policy", 1500),
  size_chart: z.string().transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "The size chart could not be read." });
      return z.NEVER;
    }
  }).pipe(sizeChart),
  order_alerts_enabled: tick,
  alert_email: z.string().trim().pipe(z.email("The alert email doesn’t look right.")),
});

/** Splits the form into the public settings row and the private one. */
export function parseSettings(form: FormData) {
  const result = settings.safeParse(Object.fromEntries(form));
  if (!result.success) return { error: result.error.issues[0].message };
  const { service_1, service_2, service_3, service_4, order_alerts_enabled, alert_email, ...rest } = result.data;
  return {
    data: {
      public: { ...rest, service_strip: [service_1, service_2, service_3, service_4] },
      private: { order_alerts_enabled, alert_email },
    },
  };
}
