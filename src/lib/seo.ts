// What search engines and AI answer engines are told about the shop: wording, structured data and llms.txt.
// Everything comes from the shop's own data, so nothing is claimed that isn't true. No server imports, so the
// unit tests can run it.
import type { Metadata } from "next";
import { rupees } from "./cart.ts";
import { facets, published, soldOut, whatsappLink, type Category, type Product } from "./catalogue.ts";

export type ShopSettings = {
  shop_name: string; whatsapp_number: string; contact_phone: string; contact_email: string; shop_address: string;
  instagram_url: string; shipping_fee: number; free_shipping_threshold: number | null; cod_enabled: boolean; exchange_policy: string;
};

const GENERIC = "Kurtis for every day and every celebration.";
const absolute = (path: string, site: string) => new URL(path, site).href;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? ""));
const count = (n: number) => `${n} ${n === 1 ? "kurti" : "kurtis"}`;

/** The share picture. Set here, not as an opengraph-image file, so a product page's own photo replaces it. */
export const SHARE_PICTURE = { url: "/images/share.jpg", width: 1200, height: 630, alt: "Look In: kurtis on silk with pink lotus flowers" };

/** A public page's title, description, one true address (canonical) and link preview. */
export function pageMeta(title: string, description: string, path: string, photo?: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Look In", type: "website", locale: "en_IN", images: [photo ?? SHARE_PICTURE] },
  };
}

/** "<" is escaped so no product text can close the script tag. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

// Words

/** A category's page heading. Names that already say kurti or kurta stay as they are. */
export const categoryHeading = (name: string) => (/kurt/i.test(name) ? name : `${name} kurtis`);

/** At most `max` letters, cut between words. */
export function clip(text: string, max = 160) {
  const clean = oneLine(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max - 1).replace(/[\s,;:.]+$/, "")}…`;
}

const inStock = (p: Product) => p.product_variants.filter((v) => v.stock > 0).map((v) => v.size);

/** What can be said about a set of kurtis today. Only sizes with stock count. */
export function catalogueFacts(products: Product[]) {
  const { sizes } = facets(products.map((p) => ({ ...p, product_variants: p.product_variants.filter((v) => v.stock > 0) })));
  const fabrics = [...new Set(products.map((p) => oneLine(p.fabric).toLowerCase()).filter(Boolean))].sort();
  const prices = products.map((p) => p.price);
  return {
    count: products.length, sizes, fabrics,
    from: prices.length ? Math.min(...prices) : null,
    to: prices.length ? Math.max(...prices) : null,
  };
}

const sizeRange = (sizes: string[]) =>
  sizes.length > 1 ? `sizes ${sizes[0]} to ${sizes.at(-1)}` : sizes.length ? `size ${sizes[0]}` : "";
const priceRange = (from: number, to: number) => (from === to ? rupees(from) : `${rupees(from)} to ${rupees(to)}`);

/** "5 kurtis in cotton and rayon, ₹999 to ₹2,499, sizes S to XL." */
export function factsLine(products: Product[]) {
  const f = catalogueFacts(products);
  if (f.from === null) return "";
  const head = f.fabrics.length ? `${count(f.count)} in ${list(f.fabrics)}` : count(f.count);
  return `${[head, priceRange(f.from, f.to!), sizeRange(f.sizes)].filter(Boolean).join(", ")}.`;
}

export function homeDescription(shop: string, products: Product[]) {
  const f = catalogueFacts(products);
  if (f.from === null) return GENERIC;
  return clip(`${count(f.count)} at ${shop}, from ${rupees(f.from)}${f.sizes.length ? `, ${sizeRange(f.sizes)}` : ""}. ${GENERIC}`);
}

/** The kurti's own first sentence, then the facts a shopper compares. The facts are never cut off. */
export function productDescription(p: Product) {
  const sizes = inStock(p);
  const facts = [p.fabric, rupees(p.price), sizes.length ? `${sizes.length > 1 ? "sizes" : "size"} ${sizes.join(", ")}` : ""]
    .filter(Boolean).map(oneLine).join(", ");
  const tail = `${facts}.${soldOut(p) ? " Sold out." : ""}`;
  const first = oneLine(p.description).match(/^.*?[.!?](?=\s|$)/)?.[0] ?? oneLine(p.description);
  const opening = first || `${p.name}${p.colour_name ? ` in ${p.colour_name.toLowerCase()}` : ""}.`;
  return `${clip(opening, Math.max(40, 160 - tail.length - 1))} ${tail}`;
}

/** The questions answered on the home page. A question appears only when the shop has a true answer. */
export function shopQuestions(settings: ShopSettings, products: Product[], ordering: boolean): [string, string][] {
  const f = catalogueFacts(products);
  const exchange = published(settings.exchange_policy);
  const { shipping_fee: fee, free_shipping_threshold: free } = settings;
  const questions: ([string, string] | false)[] = [
    f.sizes.length > 0 && ["Which sizes do the kurtis come in?",
      `We have ${sizeRange(f.sizes)} in stock at the moment. Each kurti’s page shows its own sizes, and the size guide lists body measurements.`],
    f.fabrics.length > 0 && ["Which fabrics are the kurtis made of?", `Right now: ${list(f.fabrics)}. The fabric is listed on each kurti’s page.`],
    f.from !== null && ["How much do the kurtis cost?",
      f.from === f.to ? `${rupees(f.from)} at the moment.` : `From ${rupees(f.from)} to ${rupees(f.to!)} at the moment.`],
    settings.cod_enabled && ["Is cash on delivery available?", "On selected styles. Each kurti says whether you can pay on delivery."],
    fee > 0 && ["How much is shipping?",
      `Shipping is ${rupees(fee)} per order.${free !== null ? ` Orders of ${rupees(free)} or more ship free.` : ""}`],
    Boolean(exchange) && ["Can I exchange the size?", exchange],
    ordering && ["How do I track my order?", "Enter your order number and mobile number on the Track your order page."],
    ["Do I need an account to order?", "No. You can order as a guest."],
  ];
  return questions.filter((q): q is [string, string] => Boolean(q));
}

// Structured data (schema.org)

const shopId = (site: string) => `${absolute("/", site)}#shop`;
const crumbOrder = (items: [string, string][], site: string) =>
  items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absolute(path, site) }));

export function organizationJsonLd(settings: ShopSettings, site: string) {
  const whatsapp = whatsappLink(settings.whatsapp_number);
  const instagram = settings.instagram_url.startsWith("https://") ? settings.instagram_url : "";
  return {
    "@context": "https://schema.org",
    // a shop people can walk into only once there is an address
    "@type": settings.shop_address ? "ClothingStore" : "OnlineStore",
    "@id": shopId(site),
    name: settings.shop_name,
    url: absolute("/", site),
    description: GENERIC,
    image: absolute("/images/share.jpg", site),
    ...(settings.shop_address && { address: oneLine(settings.shop_address) }),
    ...(settings.contact_phone && { telephone: settings.contact_phone }),
    ...(settings.contact_email && { email: settings.contact_email }),
    ...(instagram && { sameAs: [instagram] }),
    ...(whatsapp && { contactPoint: { "@type": "ContactPoint", contactType: "customer service", url: whatsapp } }),
  };
}

export const websiteJsonLd = (name: string, site: string) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${absolute("/", site)}#website`,
  name,
  url: absolute("/", site),
  inLanguage: "en-IN",
  publisher: { "@id": shopId(site) },
});

export function productJsonLd({ product: p, settings, category, images, siteUrl }: {
  product: Product; settings: ShopSettings; category?: string; images: string[]; siteUrl: string;
}) {
  const url = absolute(`/product/${p.slug}`, siteUrl);
  const sizes = inStock(p);
  const { shipping_fee: fee, free_shipping_threshold: free } = settings;
  const shipping = free !== null && p.price >= free ? 0 : fee;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    sku: p.slug,
    url,
    description: p.description || undefined,
    image: images.length ? images.map((src) => absolute(src, siteUrl)) : undefined,
    color: p.colour_name || undefined,
    material: p.fabric || undefined,
    size: sizes.length ? sizes : undefined,
    category,
    brand: { "@type": "Brand", name: settings.shop_name },
    offers: {
      "@type": "Offer",
      url,
      price: (p.price / 100).toFixed(2),
      priceCurrency: "INR",
      availability: `https://schema.org/${soldOut(p) ? "OutOfStock" : "InStock"}`,
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": shopId(siteUrl) },
      // a fee of 0 may only mean it isn't filled in yet, so nothing is claimed then
      ...(fee > 0 && {
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: (shipping / 100).toFixed(2), currency: "INR" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
        },
      }),
    },
  };
}

export const breadcrumbJsonLd = (trail: [name: string, path: string][], site: string) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbOrder(trail, site),
});

export const itemListJsonLd = (products: Product[], site: string) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absolute(`/product/${p.slug}`, site) })),
});

export const faqJsonLd = (questions: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
});

// llms.txt (a proposed convention: a short Markdown summary for AI assistants)

// the convention asks for under 10KB: the newest kurtis are listed, the rest are on the shop page
const LLMS_KURTIS = 30;
const LLMS_GUIDES = 20;

/** How to report a security problem (RFC 9116). The contact page is listed too, so there is always a way. */
export function securityText({ email, siteUrl, expires }: { email: string; siteUrl: string; expires: Date }) {
  return [
    ...(email ? [`Contact: mailto:${oneLine(email)}`] : []),
    `Contact: ${absolute("/contact", siteUrl)}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: en",
    `Canonical: ${absolute("/.well-known/security.txt", siteUrl)}`,
    "",
  ].join("\n");
}

export function llmsText({ settings, categories, products, posts = [], siteUrl, ordering, online }: {
  settings: ShopSettings; categories: Category[]; products: Product[]; siteUrl: string;
  /** published guides, newest first */
  posts?: { slug: string; title: string }[];
  /** ordering is switched on, and online payment is set up */
  ordering: boolean; online: boolean;
}) {
  const link = (text: string, path: string) => `[${oneLine(text).replace(/[[\]]/g, "")}](${absolute(path, siteUrl)})`;
  const f = catalogueFacts(products);
  const exchange = published(settings.exchange_policy);
  const { shipping_fee: fee, free_shipping_threshold: free } = settings;
  const cod = settings.cod_enabled && products.some((p) => p.cod_available);
  const whatsapp = whatsappLink(settings.whatsapp_number);
  const payment = ordering ? [online && "Online payment", cod && "cash on delivery on selected styles"].filter(Boolean).join("; ") : "";

  const facts = [
    f.from !== null && `Catalogue: ${factsLine(products)}`,
    "Prices are in Indian rupees. Delivery addresses in India.",
    ordering ? "Ordering: on this website, as a guest. No account is needed." : "Online ordering is not open yet.",
    payment && `Payment: ${payment}.`,
    fee > 0 && `Shipping is ${rupees(fee)} per order.${free !== null ? ` Orders of ${rupees(free)} or more ship free.` : ""}`,
    exchange && `Exchange policy: ${oneLine(exchange)}`,
    whatsapp && `WhatsApp: ${whatsapp}`,
    settings.contact_phone && `Phone: ${settings.contact_phone}`,
    settings.contact_email && `Email: ${settings.contact_email}`,
    settings.shop_address && `Shop address: ${oneLine(settings.shop_address)}`,
  ].filter(Boolean);

  const pages: [string, string][] = [
    ["All kurtis", "/shop"], ["Size guide", "/size-guide"], ["Shipping policy", "/policies/shipping"],
    ["Exchange and refund policy", "/policies/refund-exchange"], ["Contact", "/contact"], ["About", "/about"],
  ];
  const stocked = categories.filter((c) => products.some((p) => p.category_id === c.id));
  const kurtis = products.slice(0, LLMS_KURTIS).map((p) => {
    const sizes = inStock(p);
    const details = [
      p.colour_name, p.fabric.toLowerCase(), rupees(p.price),
      soldOut(p) ? "sold out" : `sizes in stock: ${sizes.join(", ")}`,
      cod && p.cod_available && "cash on delivery",
    ].filter(Boolean).map((d) => oneLine(String(d))).join(", ");
    return `- ${link(p.name, `/product/${p.slug}`)}: ${details}`;
  });

  if (products.length > LLMS_KURTIS) {
    kurtis.push(`- Listed above: the newest ${LLMS_KURTIS} of ${count(products.length)}. All of them: ${link("the shop", "/shop")}`);
  }

  return [
    `# ${settings.shop_name}`,
    `> ${settings.shop_name} is an online shop for kurtis in India. ${GENERIC}`,
    "## Facts",
    facts.map((line) => `- ${line}`).join("\n"),
    "## Pages",
    pages.map(([text, path]) => `- ${link(text, path)}`).join("\n"),
    ...(stocked.length ? ["## Categories", stocked.map((c) => `- ${link(categoryHeading(c.name), `/category/${c.slug}`)}`).join("\n")] : []),
    ...(kurtis.length ? ["## Kurtis", kurtis.join("\n")] : []),
    ...(posts.length ? ["## Guides", posts.slice(0, LLMS_GUIDES).map((p) => `- ${link(p.title, `/blog/${p.slug}`)}`).join("\n")] : []),
    "",
  ].join("\n\n");
}
