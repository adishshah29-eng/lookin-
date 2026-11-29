import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { facets, filterProducts, shopHref, SORTS, type Filters } from "@/lib/catalogue";
import { getShop, photoSrc } from "@/lib/shop";
import { Banner, ProductCard, Soon } from "../parts";
import { Menu } from "./menu";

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
      <Banner title="All kurtis" line="Daily cottons and festive sets, in every size we stock." />
      <div className="wrap">
        <Suspense fallback={<p role="status" className="note">Loading the kurtis…</p>}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

type Option = { value: string; text: string; dot?: string | null };

const isChosen = (filters: Filters, name: keyof Filters, value: string) =>
  (filters[name] ?? (name === "sort" ? "new" : "")).toLowerCase() === value.toLowerCase();

const Dot = ({ hex }: { hex?: string | null }) => (hex ? <i style={{ background: hex }} /> : null);

/** One filter's choices. Tapping the chosen one takes it off again. */
function Choices({ name, options, filters }: { name: keyof Filters; options: Option[]; filters: Filters }) {
  return options.map((o) => {
    const chosen = isChosen(filters, name, o.value);
    return (
      <Link key={o.value} href={shopHref({ ...filters, [name]: chosen ? "" : o.value })} scroll={false}
        className="chip" aria-current={chosen ? "true" : undefined}>
        <Dot hex={o.dot} />
        {o.text}
      </Link>
    );
  });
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

  const size = sizes.find((s) => isChosen(filters, "size", s));
  const colour = colours.find((c) => isChosen(filters, "colour", c.name));
  const sort = SORTS.find(([value]) => isChosen(filters, "sort", value)) ?? SORTS[0];

  return (
    <>
      <div className="filter-cats" role="group" aria-label="Category">
        <Link href={shopHref({ ...filters, category: "" })} scroll={false} className="chip"
          aria-current={filters.category ? undefined : "true"}>All</Link>
        <Choices name="category" filters={filters} options={categories.map((c) => ({ value: c.slug, text: c.name }))} />
      </div>
      <div className="refine">
        <p className="count" role="status">{shown.length} {shown.length === 1 ? "kurti" : "kurtis"}</p>
        {filtered && <Link className="clear" href={shopHref({ sort: filters.sort })} scroll={false}>Clear filters</Link>}
        <div className="menus">
          {sizes.length > 0 && (
            <Menu label="Size" value={size} chosen={Boolean(size)} layout="sizes">
              <Choices name="size" filters={filters} options={sizes.map((s) => ({ value: s, text: s }))} />
            </Menu>
          )}
          {colours.length > 0 && (
            <Menu label="Colour" value={colour && <><Dot hex={colour.hex} />{colour.name}</>} chosen={Boolean(colour)} layout="pairs">
              <Choices name="colour" filters={filters} options={colours.map((c) => ({ value: c.name, text: c.name, dot: c.hex }))} />
            </Menu>
          )}
          <Menu label="Sort" value={sort[1]} chosen={sort[0] !== "new"} layout="list">
            <Choices name="sort" filters={filters} options={SORTS.map(([value, text]) => ({ value, text }))} />
          </Menu>
        </div>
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
