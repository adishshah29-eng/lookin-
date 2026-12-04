// Google Analytics, Google Ads and the Meta Pixel. Each is off until its ID is set (.env.example), and none
// loads until the visitor accepts. Only what was looked at and bought is sent: never names, numbers or addresses.

export const IDS = {
  analytics: process.env.NEXT_PUBLIC_GA_ID ?? "",
  ads: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "",
  adsPurchase: process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL ?? "",
  meta: process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "",
};
/** True once there is anything to ask the visitor about. */
export const tracking = Boolean(IDS.analytics || IDS.ads || IDS.meta);

const KEY = "lookin-consent";
export const CONSENT_CHANGED = "lookin-consent-changed";
let memory = ""; // for browsers that refuse storage
let started = false;

export function consent(): string {
  try {
    return localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the two companies' scripts hang their functions on window */
const load = (src: string) => document.head.append(Object.assign(document.createElement("script"), { async: true, src }));

/** Loads the tags the first time they are allowed. False while they are not. */
export function start() {
  if (!tracking || consent() !== "yes") return false;
  if (started) return true;
  started = true;
  const w = window as any;
  const google = IDS.analytics || IDS.ads;
  if (google) {
    w.dataLayer ??= [];
    // Google's script reads these as `arguments` objects, not arrays
    w.gtag = function () {
      w.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
    };
    w.gtag("js", new Date());
    for (const id of [IDS.analytics, IDS.ads]) if (id) w.gtag("config", id);
    load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(google)}`);
  }
  if (IDS.meta) {
    const fbq: any = (...args: unknown[]) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args));
    Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] });
    w.fbq = w._fbq = fbq;
    fbq("set", "autoConfig", false, IDS.meta); // no automatic reading of buttons and forms
    fbq("init", IDS.meta);
    fbq("track", "PageView");
    load("https://connect.facebook.net/en_US/fbevents.js");
  }
  return true;
}

export function choose(value: "yes" | "no" | "") {
  memory = value;
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // the choice then lasts until the page closes
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED));
  if (value === "yes") start();
  if (value === "no" && started) {
    // loaded scripts can't be unloaded: remove their cookies and start the page afresh
    for (const name of document.cookie.split("; ").map((c) => c.split("=")[0])) {
      if (!/^_(ga|gid|gat|gcl|fbp|fbc)/.test(name)) continue;
      const parts = location.hostname.split(".");
      for (const domain of ["", ...parts.map((_, i) => `;domain=.${parts.slice(i).join(".")}`)]) document.cookie = `${name}=;max-age=0;path=/${domain}`;
    }
    location.reload();
  }
}

/** `price` in paise, as everywhere in the shop. */
export type Item = { id: string; name: string; price: number; qty?: number };
const EVENTS = {
  view: ["view_item", "ViewContent"],
  add: ["add_to_cart", "AddToCart"],
  checkout: ["begin_checkout", "InitiateCheckout"],
  purchase: ["purchase", "Purchase"],
} as const;

/** Tells the tags what happened. `total` in paise. `order` is the order number, so a purchase counts once. */
export function track(event: keyof typeof EVENTS, items: Item[], total: number, order?: string) {
  if (!start()) return;
  const w = window as any;
  const [google, meta] = EVENTS[event];
  const money = { currency: "INR", value: total / 100 };
  w.gtag?.("event", google, {
    ...money,
    ...(order && { transaction_id: order }),
    items: items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price / 100, quantity: i.qty ?? 1 })),
  });
  if (event === "purchase" && IDS.ads && IDS.adsPurchase) {
    w.gtag("event", "conversion", { ...money, send_to: `${IDS.ads}/${IDS.adsPurchase}`, transaction_id: order });
  }
  w.fbq?.("track", meta, {
    ...money,
    content_type: "product",
    content_ids: items.map((i) => i.id),
    num_items: items.reduce((sum, i) => sum + (i.qty ?? 1), 0),
  }, ...(order ? [{ eventID: order }] : []));
}
