// What the shop pages work out from the products. No server imports, so the unit tests can run it.
import { tidyPhone } from "./phone.ts";
import { DEFAULT_SIZES, type SizeChart } from "./product.ts";

export type Product = {
  id: string; slug: string; name: string; description: string; fabric: string; care: string; fit_notes: string;
  category_id: string | null; colour_name: string; colour_hex: string | null;
  price: number; compare_at_price: number | null; size_chart: SizeChart | null; cod_available: boolean;
  product_images: { storage_path: string; alt: string; position: number }[];
  product_variants: { id: string; size: string; stock: number; position: number }[];
  /** when the owner last saved it */
  updated_at?: string;
};
export type Category = { id: string; name: string; slug: string; show_on_home: boolean };
export type Filters = { category?: string; size?: string; colour?: string; sort?: string };

export const SORTS = [["new", "Newest"], ["low", "Price: low to high"], ["high", "Price: high to low"]] as const;
/** "Only N left" shows at this stock or below. */
export const LOW_STOCK = 3;

export const soldOut = (p: Pick<Product, "product_variants">) => p.product_variants.every((v) => v.stock === 0);

/** The newest kurti in a category that has a photo, to picture the category with. Products arrive newest first. */
export const categoryCover = (products: Product[], categoryId: string) =>
  products.find((p) => p.category_id === categoryId && p.product_images.length > 0);

/** Text from settings as customers may see it: nothing while it is still marked "[Placeholder]". */
export const published = (text: string) => (/^\s*\[placeholder\]/i.test(text) ? "" : text.trim());

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The sizes and colours there are to filter by, in the usual order. */
export function facets(products: Product[]) {
  const sizes = new Map<string, string>(), colours = new Map<string, { name: string; hex: string | null }>();
  for (const p of products) {
    for (const v of p.product_variants) sizes.set(v.size.toLowerCase(), v.size);
    const key = p.colour_name.trim().toLowerCase();
    if (key && !colours.has(key)) colours.set(key, { name: p.colour_name.trim(), hex: p.colour_hex });
  }
  const rank = (size: string) => {
    const i = DEFAULT_SIZES.findIndex((d) => same(d, size));
    return i < 0 ? DEFAULT_SIZES.length : i;
  };
  return {
    sizes: [...sizes.values()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "en", { numeric: true })),
    colours: [...colours.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** Products arrive newest first. In stock always comes before sold out. */
export function filterProducts(products: Product[], categories: Category[], { category, size, colour, sort }: Filters) {
  const categoryId = category ? categories.find((c) => c.slug === category)?.id : undefined;
  const shown = products.filter((p) =>
    (!category || (categoryId !== undefined && p.category_id === categoryId)) &&
    // a size only counts while there is stock of it
    (!size || p.product_variants.some((v) => same(v.size, size) && v.stock > 0)) &&
    (!colour || same(p.colour_name, colour)));
  const byPrice = sort === "low" ? 1 : sort === "high" ? -1 : 0;
  return shown.sort((a, b) => Number(soldOut(a)) - Number(soldOut(b)) || byPrice * (a.price - b.price));
}

/** The shop page's address for these filters. */
export function shopHref(filters: Filters) {
  const query = new URLSearchParams(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1]) && entry[1] !== "new"),
  ).toString();
  return query ? `/shop?${query}` : "/shop";
}

/** A WhatsApp chat link, or null until the shop has a number. Ten digits are taken as Indian. */
export function whatsappLink(number: string, message?: string) {
  const digits = tidyPhone(number).replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
