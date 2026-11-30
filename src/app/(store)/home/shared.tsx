// Sections the homepage designs share. Each design colours them with its own theme (themes.css).
import Link from "next/link";
import { categoryCover, type Category, type Product } from "@/lib/catalogue";
import { faqJsonLd } from "@/lib/seo";
import { CategoryIcon, Icon, serviceIcon } from "../icons";
import { JsonLd, Petal, Photo, photoLabel, ProductCard, Rule, Soon } from "../parts";
import type { HomeData } from "./data";

// General facts about common kurti fabrics, not a statement of what the shop stocks.
export const FABRICS = [
  ["Cotton", "Breathes well, easy for every day"],
  ["Rayon", "Soft, with a fluid drape"],
  ["Silk blend", "A gentle sheen for festive wear"],
  ["Georgette", "Light and flowing"],
];

export const HEADLINE = "Kurtis for every day and every celebration";
export const SUBLINE = "Easy cottons for work days, richer pieces for festive ones.";

export const ShopNew = () => <a href="#new" className="btn">Shop new arrivals <Icon name="arrow" /></a>;

/** A product photo that opens its kurti. */
export function Shot({ product: p, sizes, eager }: { product: Product; sizes: string; eager?: boolean }) {
  const photo = p.product_images[0];
  const tile = <Photo path={photo?.storage_path} label={photoLabel(p, photo?.alt)} sizes={sizes} eager={eager} />;
  // development samples have no page to open
  return p.slug ? <Link href={`/product/${p.slug}`} className="shot">{tile}</Link> : <span className="shot">{tile}</span>;
}

/** A design's own artwork (made with ChatGPT). Decoration, not a kurti the shop sells, so it isn't described as one. */
export const Art = ({ src, sizes }: { src: string; sizes: string }) => (
  <span className="art"><Photo path={src} label="" sizes={sizes} eager /></span>
);

export function NewKurtis({ d, className }: { d: HomeData; className?: string }) {
  return (
    <section id="new" className={className}>
      <div className="wrap">
        <div className="head">
          <h2>New arrivals</h2>
          <Rule />
          {d.samples && <p>Sample items, visible only on your computer. Add products to replace them.</p>}
        </div>
        {d.newIn.length === 0 ? <Soon /> : <div className="cards">{d.newIn.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
        <ViewAll d={d} />
      </div>
    </section>
  );
}

export const ViewAll = ({ d }: { d: HomeData }) =>
  d.products.length > 0 ? (
    <div className="buttons more">
      <Link href="/shop" className="btn outline">View all kurtis <Icon name="arrow" /></Link>
    </div>
  ) : null;

/** A category pictured by its newest kurti, or by the garment drawing until it has a photo. */
export function CategoryTile({ category: c, d, sizes }: { category: Category; d: HomeData; sizes: string }) {
  const photo = categoryCover(d.products, c.id)?.product_images[0];
  return (
    <Link href={`/category/${c.slug}`} className="ctile">
      <span className="pic">{photo ? <Photo path={photo.storage_path} label="" sizes={sizes} /> : <CategoryIcon slug={c.slug} />}</span>
      <b>{c.name}</b>
    </Link>
  );
}

export function Categories({ d, className }: { d: HomeData; className: string }) {
  if (!d.featured.length) return null;
  return (
    <section id="categories" className={className}>
      <div className="wrap">
        <div className="head">
          <h2>Shop by category</h2>
          <Rule />
        </div>
        <div className="ctiles">
          {d.featured.map((c) => <CategoryTile key={c.id} category={c} d={d} sizes="(max-width: 700px) 50vw, 33vw" />)}
        </div>
      </div>
    </section>
  );
}

export function Fabrics({ className }: { className: string }) {
  return (
    <section id="fabric" className={className}>
      <div className="wrap">
        <div className="head">
          <h2>Know your fabric</h2>
          <p>The fabric decides how a kurti feels by evening.</p>
        </div>
        <dl className="fabrics">
          {FABRICS.map(([fabric, feel]) => <div key={fabric}><dt>{fabric}</dt><dd>{feel}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

export const Packed = ({ d }: { d: HomeData }) => (
  <section className="packed">
    <div className="wrap">
      <h2>Packed by our own hands</h2>
      <p>Every order is packed at {d.name}.</p>
    </div>
  </section>
);

export function Services({ d }: { d: HomeData }) {
  if (!d.services.length) return null;
  return (
    <section className="services">
      <div className="wrap">
        <ul>
          {d.services.map((s) => <li key={s}><Icon name={serviceIcon(s)} />{s}</li>)}
        </ul>
      </div>
    </section>
  );
}

export function Questions({ d }: { d: HomeData }) {
  return (
    <section id="questions">
      <JsonLd data={faqJsonLd(d.questions)} />
      <div className="wrap faq">
        <div>
          <h2>Questions, answered</h2>
          {d.whatsapp && <a href={d.whatsapp} className="btn">Message us <Icon name="arrow" /></a>}
        </div>
        <div>
          {d.questions.map(([q, a]) => (
            <details key={q}>
              <summary>{q}<Icon name="plus" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Follow({ d, petals }: { d: HomeData; petals?: boolean }) {
  const { name, whatsapp, instagram } = d;
  return (
    <section className="follow">
      <div className="wrap">
        <div className="panel">
          {petals && <><Petal n={2} /><Petal n={3} /></>}
          <h2>See it first</h2>
          <p>{whatsapp || instagram ? `Follow ${name} for new styles, or ask us anything.` : "New styles appear here first."}</p>
          <div className="buttons">
            {whatsapp && <a className="btn" href={whatsapp}>WhatsApp <Icon name="arrow" /></a>}
            {instagram && <a className="btn outline" href={instagram}>Instagram <Icon name="arrow" /></a>}
            {!whatsapp && !instagram && <a className="btn" href="#new">See what&rsquo;s new <Icon name="arrow" /></a>}
          </div>
        </div>
      </div>
    </section>
  );
}
