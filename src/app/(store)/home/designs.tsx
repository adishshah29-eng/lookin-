// Five homepage designs, each its own world. Same content and the same section links as the original.
import Link from "next/link";
import { Icon } from "../icons";
import { ProductCard, Soon } from "../parts";
import type { HomeData } from "./data";
import {
  Art, Categories, CategoryTile, Fabrics, Follow, HEADLINE, NewKurtis, Packed, Questions, Services, Shot, ShopNew, SUBLINE,
  ViewAll,
} from "./shared";

type Props = { d: HomeData; art: string };

/** A hand-printing workshop: the headline on an indigo field beside the artwork, printed borders between. */
export const BlockPrint = ({ d, art }: Props) => (
  <main data-layout="blockprint">
    <header className="bp-hero">
      <div className="bp-title">
        <h1>{HEADLINE}</h1>
        <p>{SUBLINE}</p>
        <ShopNew />
      </div>
      <Art src={art} sizes="(max-width: 820px) 100vw, 55vw" />
    </header>
    <div className="bp-border" aria-hidden="true" />
    <NewKurtis d={d} />
    <Categories d={d} className="bp-cats" />
    <Fabrics className="bp-fabric" />
    <Packed d={d} />
    <Services d={d} />
    <Questions d={d} />
    <Follow d={d} />
  </main>
);

/** A fashion magazine: the headline across the page, then big pictures set unevenly. */
export const Studio = ({ d, art }: Props) => (
  <main data-layout="studio">
    <header className="st-hero">
      <div className="wrap">
        <h1>{HEADLINE}</h1>
        <div className="st-intro">
          <p>{SUBLINE}</p>
          <ShopNew />
        </div>
        <div className="st-spread">
          <Art src={art} sizes="(max-width: 700px) 100vw, 50vw" />
          {d.newIn.slice(0, 2).map((p) => <Shot key={p.id} product={p} sizes="(max-width: 700px) 50vw, 25vw" eager />)}
        </div>
      </div>
    </header>
    <NewKurtis d={d} className="st-new" />
    {d.featured.length > 0 && (
      <section id="categories" className="st-index">
        <div className="wrap">
          <div className="head"><h2>Shop by category</h2></div>
          {d.featured.map((c) => <CategoryTile key={c.id} category={c} d={d} sizes="160px" />)}
        </div>
      </section>
    )}
    <Fabrics className="st-fabric" />
    <Packed d={d} />
    <Services d={d} />
    <Questions d={d} />
    <Follow d={d} />
  </main>
);

/** Sandstone and teal: every picture stands in an arched window, categories first. */
export const Haveli = ({ d, art }: Props) => (
  <main data-layout="haveli">
    <header className="hv-hero">
      <div className="wrap">
        <div>
          <h1>{HEADLINE}</h1>
          <p>{SUBLINE}</p>
          <ShopNew />
        </div>
        <Art src={art} sizes="(max-width: 820px) 90vw, 40vw" />
      </div>
    </header>
    <Categories d={d} className="hv-cats" />
    <NewKurtis d={d} className="hv-new" />
    <Fabrics className="hv-fabric" />
    <Packed d={d} />
    <Services d={d} />
    <Questions d={d} />
    <Follow d={d} />
  </main>
);

/** Festival night: the artwork fills the opening, the newest kurtis slide in one row. */
export const Midnight = ({ d, art }: Props) => (
  <main data-layout="midnight">
    <header className="mn-hero">
      <Art src={art} sizes="100vw" />
      <div className="mn-title">
        <h1>{HEADLINE}</h1>
        <p>{SUBLINE}</p>
        <ShopNew />
      </div>
    </header>
    <NewKurtis d={d} className="mn-new" />
    <Categories d={d} className="mn-cats" />
    <Fabrics className="mn-fabric" />
    <Packed d={d} />
    <Services d={d} />
    <Questions d={d} />
    <Follow d={d} />
  </main>
);

/** A cloth market: blocks of colour with the categories in the opening, then a row for each category. */
export function Bazaar({ d, art }: Props) {
  const rows = d.featured
    .map((category) => ({ category, kurtis: d.products.filter((p) => p.category_id === category.id).slice(0, 8) }))
    // one kurti alone makes a thin row, and it already shows under New arrivals
    .filter((r) => r.kurtis.length > 1);
  return (
    <main data-layout="bazaar">
      <header className="bz-hero">
        <div className="wrap">
          <div className="bz-title">
            <h1>{HEADLINE}</h1>
            <p>{SUBLINE}</p>
            <ShopNew />
          </div>
          <Art src={art} sizes="(max-width: 820px) 100vw, 45vw" />
          {d.featured.length > 0 && (
            <div id="categories" className="bz-blocks">
              {d.featured.map((c) => (
                <Link key={c.id} href={`/category/${c.slug}`}>{c.name} <Icon name="arrow" /></Link>
              ))}
            </div>
          )}
        </div>
      </header>
      <section id="new">
        <div className="wrap">
          <div className="head"><h2>New arrivals</h2></div>
          {d.newIn.length === 0 ? <Soon /> : <div className="cards">{d.newIn.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
          <ViewAll d={d} />
        </div>
      </section>
      {rows.map(({ category, kurtis }) => (
        <section key={category.id} className="bz-row">
          <div className="wrap">
            <div className="bz-head">
              <h2>{category.name}</h2>
              <Link href={`/category/${category.slug}`}>See all<span className="sr-only"> {category.name}</span> <Icon name="arrow" /></Link>
            </div>
            <div className="cards rail">{kurtis.map((p) => <ProductCard key={p.id} product={p} />)}</div>
          </div>
        </section>
      ))}
      <Fabrics className="bz-fabric" />
      <Packed d={d} />
      <Services d={d} />
      <Questions d={d} />
      <Follow d={d} />
    </main>
  );
}
