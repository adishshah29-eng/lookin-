// Pieces the shop's pages share.
import Image from "next/image";
import Link from "next/link";
import { soldOut, type Product } from "@/lib/catalogue";
import { photoSrc, rupees } from "@/lib/shop";
import type { SizeChart } from "@/lib/product";
import { jsonLd } from "@/lib/seo";
import { Icon } from "./icons";

/** Structured data for search engines and AI answer engines. */
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;

export const Rule = () => <div className="rule" aria-hidden="true"><i /></div>;

/** The top of every page but home: the hero's silk, the title, the gold rule, a line under it. */
export const Banner = ({ title, line, children }: { title: string; line?: React.ReactNode; children?: React.ReactNode }) => (
  <header className="banner">
    <span className="banner-petals" aria-hidden="true"><Petal n={1} /><Petal n={3} /><Petal n={2} /></span>
    <div className="wrap">
      <h1>{title}</h1>
      <Rule />
      {line && <p>{line}</p>}
      {children}
    </div>
  </header>
);

/** A page that is mostly words: About, Contact and the policies. */
export const Doc = ({ title, line, children, after }: { title: string; line?: string; children: React.ReactNode; after?: React.ReactNode }) => (
  <main className="doc">
    <Banner title={title} line={line} />
    <div className="wrap">
      <div className="narrow">{children}</div>
      {after}
    </div>
  </main>
);

/** The service lines from settings that are true today: tracking only with ordering, WhatsApp only with a number. */
export const liveServices = (lines: string[], ordering: boolean, whatsapp: boolean, cod: boolean) =>
  lines.filter((s) => s && (ordering || !/track/i.test(s)) && (whatsapp || !/whatsapp/i.test(s)) && (cod || !/\bcod\b|cash on delivery/i.test(s)));

/** Four more kurtis: the same category first, then the newest. Nothing when there are none. */
export function MoreKurtis({ products, title = "You may also like", exclude, categoryId }: {
  products: Product[]; title?: string; exclude?: string; categoryId?: string | null;
}) {
  const others = products.filter((p) => p.id !== exclude && !soldOut(p));
  const picks = [...others.filter((p) => categoryId && p.category_id === categoryId), ...others.filter((p) => !categoryId || p.category_id !== categoryId)].slice(0, 4);
  if (!picks.length) return null;
  return (
    <section className="more-kurtis">
      <div className="head">
        <h2>{title}</h2>
        <Rule />
      </div>
      <div className="cards">{picks.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  );
}

// the petals cut from the hero artwork, with their pixel sizes
const PETALS = [[167, 98], [230, 88], [194, 132]];
export const Petal = ({ n, eager }: { n: number; eager?: boolean }) => (
  <Image src={`/images/petal-${n}.webp`} alt="" width={PETALS[n - 1][0]} height={PETALS[n - 1][1]} loading={eager ? "eager" : undefined} />
);

/** A bundled or Supabase Storage photo, or a labelled placeholder until there is one. */
export function Photo({ path, label, sizes = "100vw", eager, position }: {
  path?: string; label: string; sizes?: string; eager?: boolean; position?: string;
}) {
  return (
    <span className="tile">
      {path ? (
        <Image src={photoSrc(path)} alt={label} fill sizes={sizes} style={position ? { objectPosition: position } : undefined}
          loading={eager ? "eager" : undefined} fetchPriority={eager ? "high" : undefined} />
      ) : (
        <span className="blank" role="img" aria-label={`Photo to come: ${label}`}>{label}</span>
      )}
    </span>
  );
}

export const Price = ({ price, was }: { price: number; was: number | null }) => (
  <p className="price">
    {rupees(price)}
    {was && <s><span className="sr-only">was </span>{rupees(was)}</s>}
  </p>
);

export const Colour = ({ name, hex }: { name: string; hex: string | null }) =>
  name ? (
    <p className="colour">
      {hex && <i style={{ background: hex }} />}
      {name}
    </p>
  ) : null;

export const photoLabel = (p: Pick<Product, "name" | "colour_name">, alt?: string) =>
  alt || [p.name, p.colour_name].filter(Boolean).join(", ");

export function ProductCard({ product: p, eager }: { product: Product; eager?: boolean }) {
  const [first, second] = p.product_images;
  const sizes = "(max-width: 1000px) 50vw, 25vw";
  const body = (
    <>
      <span className="shots">
        <Photo path={first?.storage_path} label={photoLabel(p, first?.alt)} sizes={sizes} eager={eager} />
        {/* the second photo fades in under a mouse pointer */}
        {second && <Image className="second" src={photoSrc(second.storage_path)} alt="" fill sizes={sizes} />}
      </span>
      {soldOut(p) && <span className="off">Sold out</span>}
      <div className="meta">
        <h3>{p.name}</h3>
        <Price price={p.price} was={p.compare_at_price} />
        <Colour name={p.colour_name} hex={p.colour_hex} />
      </div>
    </>
  );
  // development samples have no page to open
  return <article className="card">{p.slug ? <Link href={`/product/${p.slug}`}>{body}</Link> : body}</article>;
}

/** Shown on the cart and checkout pages while ordering is switched off. */
export const Closed = () => (
  <div className="empty-cart">
    <p className="note">Online ordering is coming soon.</p>
    <Link href="/shop" className="btn">See all kurtis <Icon name="arrow" /></Link>
  </div>
);

/** Shown until the first product is added. */
export const Soon = () => (
  <div className="soon">
    <Petal n={1} />
    <Petal n={3} />
    <Icon name="lotus" />
    <h3>New styles are coming soon</h3>
    <p>Check back for the first collection.</p>
  </div>
);

export function SizeTable({ chart }: { chart: SizeChart }) {
  return (
    <div className="chart">
      <table>
        <caption>Body measurements in {chart.unit === "cm" ? "centimetres" : "inches"}</caption>
        <thead>
          <tr>
            <th scope="col">Size</th>
            {chart.columns.map((c) => <th scope="col" key={c}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {chart.rows.map((row) => (
            <tr key={row.size}>
              <th scope="row">{row.size}</th>
              {row.values.map((v, i) => <td key={chart.columns[i]}>{v ?? "–"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
