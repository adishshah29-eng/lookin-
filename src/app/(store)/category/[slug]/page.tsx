import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { filterProducts, shopHref } from "@/lib/catalogue";
import { breadcrumbJsonLd, categoryHeading, clip, factsLine, itemListJsonLd, pageMeta } from "@/lib/seo";
import { getShop, photoSrc, siteUrl } from "@/lib/shop";
import { Banner, JsonLd, ProductCard, Soon } from "../../parts";

/** One category on its own address: the page a search for it should land on. */
async function find(params: PageProps<"/category/[slug]">["params"]) {
  const { slug } = await params;
  const { categories, products } = await getShop();
  const category = categories.find((c) => c.slug === slug);
  const shown = category ? filterProducts(products, categories, { category: slug }) : [];
  return { category, shown };
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { category, shown } = await find(params);
  if (!category) return { title: "Category not found · Look In", robots: { index: false } };
  const heading = categoryHeading(category.name);
  const photo = shown.find((p) => p.product_images.length)?.product_images[0];
  return {
    ...pageMeta(`${heading} · Look In`, clip(`${heading} at Look In. ${factsLine(shown) || "New styles are coming soon."}`),
      `/category/${category.slug}`, photo && photoSrc(photo.storage_path)),
    // nothing to find there yet
    ...(!shown.length && { robots: { index: false } }),
  };
}

export default async function Category({ params }: PageProps<"/category/[slug]">) {
  const { category, shown } = await find(params);
  if (!category) notFound();
  const heading = categoryHeading(category.name);
  return (
    <main className="shop">
      <JsonLd data={breadcrumbJsonLd([["Home", "/"], ["All kurtis", "/shop"], [heading, `/category/${category.slug}`]], siteUrl)} />
      {shown.length > 0 && <JsonLd data={itemListJsonLd(shown, siteUrl)} />}
      <Banner title={heading} line={factsLine(shown) || undefined} />
      <div className="wrap">
        {shown.length ? (
          <>
            <h2 className="sr-only">Kurtis in this category</h2>
            <div className="cards">
              {shown.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 4} />)}
            </div>
          </>
        ) : (
          <Soon />
        )}
        <div className="buttons more">
          <Link href={shopHref({ category: category.slug })} className="btn outline">Filter by size and colour</Link>
          <Link href="/size-guide" className="btn outline">Size guide</Link>
        </div>
      </div>
    </main>
  );
}
