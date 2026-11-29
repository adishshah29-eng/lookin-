import type { MetadataRoute } from "next";
import { publishedPosts } from "@/lib/posts";
import { getShop, photoSrc, siteUrl } from "@/lib/shop";

const PAGES = ["/", "/shop", "/size-guide", "/about", "/contact",
  "/policies/terms", "/policies/privacy", "/policies/refund-exchange", "/policies/shipping"];

/** The pages worth finding in a search: the fixed ones, each published guide, each category with kurtis in it, and each kurti. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ categories, products }, posts] = await Promise.all([getShop(), publishedPosts()]);
  const url = (path: string) => new URL(path, siteUrl).href;
  return [
    ...PAGES.map((path) => ({ url: url(path) })),
    ...(posts.length ? [{ url: url("/blog") }] : []),
    ...posts.map((p) => ({ url: url(`/blog/${p.slug}`), lastModified: p.date })),
    ...categories.filter((c) => products.some((p) => p.category_id === c.id)).map((c) => ({ url: url(`/category/${c.slug}`) })),
    ...products.map((p) => ({
      url: url(`/product/${p.slug}`),
      lastModified: p.updated_at,
      images: p.product_images.map((i) => url(photoSrc(i.storage_path))),
    })),
  ];
}
