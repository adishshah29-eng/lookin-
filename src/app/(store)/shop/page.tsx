import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { facets, filterProducts, shopHref, SORTS, type Filters } from "@/lib/catalogue";
import { getShop, photoSrc } from "@/lib/shop";
import { ProductCard, Rule, Soon } from "../parts";

/** A shared category link previews with that category's name and its first photo. */
export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const { category } = await searchParams;
  const { categories, products } = await getShop();
  const chosen = categories.find((c) => c.slug === category);
  if (!chosen) return { title: "All kurtis · Look In", description: "Browse every kurti by size, colour, category and price." };
  const title = `${chosen.name} · Look In`;
  const description = `${chosen.name} at Look In: choose by size, colour and price.`;
  const photo = products.find((p) => p.category_id === chosen.id && p.product_images.length)?.product_images[0];
  return {
    title,
    description,
    // without a photo the shop's own share picture stays
    ...(photo && {
      openGraph: { title, description, siteName: "Look In", type: "website", images: [photoSrc(photo.storage_path)] },
    }),
  };
}

export default function Shop({ searchParams }: PageProps<"/shop">) {
  return (
    <main className="shop">
      <div className="wrap">
        <div className="head">
          <h1>All kurtis</h1>
          <Rule />
        </div>
        <Suspense fallback={<p role="status" className="note">Loading the kurtis…</p>}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

type Option = { value: string; text: string; dot?: string | null };

/** One row of filter chips. Tapping the chosen chip takes it off again. */
function Row({ title, name, options, filters }: { title: string; name: keyof Filters; options: Option[]; filters: Filters }) {
  if (!options.length) return null;
  return (
    <div className="filter" role="group" aria-label={title}>
      <span className="filter-title" aria-hidden="true">{title}</span>
      <div className="chips">
        {options.map((o) => {
          const chosen = (filters[name] ?? (name === "sort" ? "new" : "")).toLowerCase() === o.value.toLowerCase();
          return (
            <Link key={o.value} href={shopHref({ ...filters, [name]: chosen ? "" : o.value })} scroll={false}
              className="chip" aria-current={chosen ? "true" : undefined}>
              {o.dot && <i style={{ background: o.dot }} />}
              {o.text}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/shop">["searchParams"] }) {
  const query = await searchParams;
  const one = (key: keyof Filters) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const filters: Filters = { category: one("category"), size: one("size"), colour: one("colour"), sort: one("sort") };

  const { categories, products } = await getShop();
  if (!products.length) return <Soon />;

  const shown = filterProducts(products, categories, filters);
  const { sizes, colours } = facets(products);
  const filtered = Boolean(filters.category || filters.size || filters.colour);

  return (
    <>
      <div className="filters">
        <Row title="Category" name="category" filters={filters} options={categories.map((c) => ({ value: c.slug, text: c.name }))} />
        <Row title="Size" name="size" filters={filters} options={sizes.map((s) => ({ value: s, text: s }))} />
        <Row title="Colour" name="colour" filters={filters} options={colours.map((c) => ({ value: c.name, text: c.name, dot: c.hex }))} />
        <Row title="Sort" name="sort" filters={filters} options={SORTS.map(([value, text]) => ({ value, text }))} />
      </div>
      <div className="count">
        <p role="status">{shown.length} {shown.length === 1 ? "kurti" : "kurtis"}</p>
        {filtered && <Link href={shopHref({ sort: filters.sort })} scroll={false}>Clear filters</Link>}
      </div>
      {shown.length ? (
        <div className="cards">
          {shown.map((p, i) => <ProductCard key={p.id} product={p} eager={i < 4} />)}
        </div>
      ) : (
        <p className="note">No kurtis match these filters. Try another size or colour.</p>
      )}
    </>
  );
}
