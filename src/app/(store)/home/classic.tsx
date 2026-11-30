// The original homepage: silk, lotus and petals, with a wall of kurti photos under the headline.
import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { rupees } from "@/lib/shop";
import { Depth } from "../depth";
import { CategoryIcon, Icon } from "../icons";
import { Petal, Photo, photoLabel, Rule } from "../parts";
import type { HomeData } from "./data";
import { FABRICS, Follow, HEADLINE, NewKurtis, Questions, Services, ShopNew, SUBLINE } from "./shared";

// The hero's five columns of cards, left to right. Each card: the photo that belongs in it, a reference
// picture, the product whose first photo fills it, and which part of that photo to keep in view.
// shortcut: demo products picked by web address; a card falls back when its kurti is hidden or gone.
// Replace with the client's seven hero photos.
// shortcut: the reference pictures are not Look In's kurtis and have no confirmed permission, so development only.
const dev = (file: string) => (process.env.NODE_ENV === "development" ? `/images/ref/${file}.webp` : undefined);
type Card = [label: string, reference: string | undefined, slug: string, position?: string];
const HERO_COLUMNS: Card[][] = [
  [
    ["Kurta, waist up", dev("hero-maroon"), "blush-pink-embroidered-v-neck-kurta"],
    ["Fabric close-up", dev("hero-maroon-fabric"), "black-printed-kurta-with-dupatta", "50% 55%"],
  ],
  [["Festive kurta, full length", dev("festive-navy"), "olive-green-peplum-sharara-set"]],
  [["Everyday kurta, full length", dev("hero-floral"), "rani-pink-printed-short-kurta"]],
  [["Kurta set, full length", dev("mustard"), "powder-blue-asymmetric-sharara-set"]],
  [
    ["Kurta, side view", dev("hero-green"), "maroon-embroidered-kurta-set-with-dupatta"],
    ["Neckline close-up", dev("hero-cream-fabric"), "sky-blue-embroidered-v-neck-kurta", "50% 100%"],
  ],
];

const Bloom = ({ file, width, height, className }: { file: string; width: number; height: number; className: string }) => (
  <Image src={`/images/${file}.webp`} alt="" width={width} height={height} className={className} loading="eager" />
);
const petals = (list: number[]) => list.map((n, i) => <Petal key={i} n={n} eager />);

export function Classic({ d }: { d: HomeData }) {
  preload("/images/silk.webp", { as: "image", fetchPriority: "high" });
  const { name, products, newIn, featured } = d;
  const newest = newIn[0];

  return (
    <main data-layout="classic">
      <header className="hero">
        {/* back to front: far petals, the photos, the flowers, petals close to the eye */}
        <span className="layer far" aria-hidden="true">
          {petals([2, 1, 3, 1])}
          <Bloom file="flower-left" width={520} height={742} className="bloom-left" />
        </span>
        <div className="intro">
          <h1>{HEADLINE}</h1>
          <p>{SUBLINE}</p>
          <ShopNew />
        </div>
        <div className="collage">
          {HERO_COLUMNS.map((column) => (
            <div className="col" key={column[0][0]}>
              {column.map(([label, reference, slug, position]) => {
                const kurti = products.find((p) => p.slug === slug);
                const shot = kurti?.product_images[0];
                return (
                  <Photo key={label} path={shot?.storage_path ?? reference} label={shot ? photoLabel(kurti, shot.alt) : label}
                    position={shot && position} sizes="(max-width: 700px) 33vw, 20vw" eager />
                );
              })}
            </div>
          ))}
        </div>
        <span className="layer mid" aria-hidden="true">
          <Bloom file="leaf-right" width={234} height={194} className="leaf-top" />
          <Bloom file="leaf-right" width={234} height={194} className="leaf-low" />
          <Bloom file="flower-right" width={201} height={366} className="bloom-right" />
          {petals([1, 3, 2, 2, 3])}
        </span>
        <span className="layer near" aria-hidden="true">{petals([3, 1, 2])}</span>
        <Depth />
      </header>

      <NewKurtis d={d} />

      {featured.length > 0 && (
        <section id="categories">
          <div className="wrap">
            <div className="head">
              <h2>Shop by category</h2>
              <Rule />
            </div>
            <div className="cats">
              {featured.map((c) => (
                <Link href={`/category/${c.slug}`} className="cat" key={c.id}>
                  <Petal n={1} />
                  <CategoryIcon slug={c.slug} />
                  <b>{c.name}</b>
                  <Petal n={2} />
                  <Petal n={3} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="ordering">
        <div className="wrap stories">
          {/* shortcut: this and the two fabric pictures below are AI-made; real shop photos replace them */}
          <div className="wide"><Photo path="/images/packing.webp" label="Hands packing a folded kurti into a parcel" sizes="(max-width: 820px) 100vw, 66vw" /></div>
          <div className="panel deep">
            <h2>Packed by our own hands</h2>
            <p>Every order is packed at {name}.</p>
          </div>
        </div>
      </section>

      <section id="fabric">
        <div className="wrap stories">
          <Photo path="/images/fabrics.webp" label="A stack of folded kurti fabrics" sizes="(max-width: 820px) 100vw, 33vw" />
          <div className="panel">
            <h2>Know your fabric</h2>
            <p>The fabric decides how a kurti feels by evening.</p>
            <dl>
              {FABRICS.map(([fabric, feel]) => (
                <div key={fabric}><dt>{fabric}</dt><dd>{feel}</dd></div>
              ))}
            </dl>
          </div>
          <Photo path="/images/print.webp" label="Close-up of a floral print on cotton" sizes="(max-width: 820px) 100vw, 33vw" />
        </div>
      </section>

      {newIn.length >= 5 && (
        <section className="feature">
          <div className="wrap">
            <div className="head">
              <h2>Newest in the shop</h2>
              <Rule />
            </div>
            <div className="pair">
              <div className="info">
                <h3>{newest.name}</h3>
                {newest.colour_name && <p>{newest.colour_name}</p>}
                <p className="price">{rupees(newest.price)}</p>
                {newest.slug && (
                  <Link href={`/product/${newest.slug}`} className="btn">View this kurti <Icon name="arrow" /></Link>
                )}
              </div>
              <Photo
                path={newest.product_images[0]?.storage_path}
                label={newest.name}
                sizes="(max-width: 820px) 100vw, 50vw"
              />
            </div>
          </div>
        </section>
      )}

      <Services d={d} />
      <Questions d={d} />
      <Follow d={d} petals />
    </main>
  );
}
