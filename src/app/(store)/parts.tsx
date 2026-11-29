// Pieces the shop's pages share.
import Image from "next/image";
import Link from "next/link";
import { soldOut, type Product } from "@/lib/catalogue";
import { photoSrc, rupees } from "@/lib/shop";
import type { SizeChart } from "@/lib/product";
import { Icon } from "./icons";

export const Rule = () => <div className="rule" aria-hidden="true"><i /></div>;

/** A page that is mostly words: About, Contact and the policies. */
export const Doc = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main className="doc">
    <div className="wrap">
      <div className="head">
        <h1>{title}</h1>
        <Rule />
      </div>
      <div className="narrow">{children}</div>
    </div>
  </main>
);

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
