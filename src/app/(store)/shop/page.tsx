import { CardsSk, Loading } from "@/components/sk";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { facets, filterProducts, shopHref, SORTS, type Filters } from "@/lib/catalogue";
import { pageMeta } from "@/lib/seo";
import { getShop } from "@/lib/shop";
import { Banner, ProductCard, Soon } from "../parts";
import { Menu } from "./menu";

// every filtered view counts as this one page; each category has its own at /category/…
export const metadata: Metadata = pageMeta("All kurtis · Look In", "Browse every kurti by size, colour, category and price.", "/shop");

export default function Shop({ searchParams }: PageProps<"/shop">) {
  return (
    <main className="shop">
      <Banner title="All kurtis" line="Daily cottons and festive sets, in every size we stock." />
      <div className="wrap">
        <Suspense fallback={<Loading><CardsSk /></Loading>}>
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
