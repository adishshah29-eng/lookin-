import type { MetadataRoute } from "next";
import { shopHref } from "@/lib/catalogue";
import { getShop, siteUrl } from "@/lib/shop";

const PAGES = ["/", "/shop", "/size-guide", "/about", "/contact",
  "/policies/terms", "/policies/privacy", "/policies/refund-exchange", "/policies/shipping"];

/** The pages worth finding in a search: the fixed ones, each category with kurtis in it, and each kurti. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, products } = await getShop();
  return [
    ...PAGES,
    ...categories.filter((c) => products.some((p) => p.category_id === c.id)).map((c) => shopHref({ category: c.slug })),
    ...products.map((p) => `/product/${p.slug}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}
