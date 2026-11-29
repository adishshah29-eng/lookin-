import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { preload } from "react-dom";
import { SAMPLE_PRODUCTS } from "@/lib/samples";
import { whatsappLink } from "@/lib/catalogue";
import { ordersOpen } from "@/lib/server";
import { faqJsonLd, homeDescription, pageMeta, shopQuestions } from "@/lib/seo";
import { getShop, rupees } from "@/lib/shop";
import { Depth } from "./depth";
import { CategoryIcon, Icon, serviceIcon } from "./icons";
import { JsonLd, liveServices, Petal, Photo, photoLabel, ProductCard, Rule, Soon } from "./parts";

// General facts about common kurti fabrics, not a statement of what the shop stocks.
const FABRICS = [
  ["Cotton", "Breathes well, easy for every day"],
  ["Rayon", "Soft, with a fluid drape"],
  ["Silk blend", "A gentle sheen for festive wear"],
  ["Georgette", "Light and flowing"],
];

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

export async function generateMetadata(): Promise<Metadata> {
  const { settings, products } = await getShop();
  const name: string = settings.shop_name;
  return pageMeta(`${name}: Kurtis for Every Day and Festive Wear`, homeDescription(name, products), "/");
}

export default async function Home() {
  preload("/images/silk.webp", { as: "image", fetchPriority: "high" });
  const { settings, categories, products } = await getShop();

  const samples = process.env.NODE_ENV === "development" && products.length === 0;
  const newIn = samples ? SAMPLE_PRODUCTS : products.slice(0, 8);
  const featured = categories.filter((c) => c.show_on_home).slice(0, 3);
  const newest = newIn[0];

  const name: string = settings.shop_name;

  const whatsapp = whatsappLink(String(settings.whatsapp_number));
  const instagram = String(settings.instagram_url).startsWith("https://") ? settings.instagram_url : null;

  // only promise what works: tracking comes with ordering, WhatsApp with a number
  const services = liveServices(settings.service_strip as string[], ordersOpen(), Boolean(whatsapp));
  const questions = shopQuestions(settings, products, ordersOpen());

  return (
    <main>
        <header className="hero">
          {/* back to front: far petals, the photos, the flowers, petals close to the eye */}
          <span className="layer far" aria-hidden="true">
            {petals([2, 1, 3, 1])}
            <Bloom file="flower-left" width={520} height={742} className="bloom-left" />
          </span>
          <div className="intro">
            <h1>Kurtis for every day and every celebration</h1>
            <p>Easy cottons for work days, richer pieces for festive ones.</p>
            <a href="#new" className="btn">Shop new arrivals <Icon name="arrow" /></a>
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

        <section id="new">
          <div className="wrap">
            <div className="head">
              <h2>New arrivals</h2>
              <Rule />
              {samples && <p>Sample items, visible only on your computer. Add products to replace them.</p>}
            </div>
            {newIn.length === 0 ? (
              <Soon />
            ) : (
              <div className="cards">
                {newIn.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            )}
            {products.length > 0 && (
              <div className="buttons more">
                <Link href="/shop" className="btn outline">View all kurtis <Icon name="arrow" /></Link>
              </div>
            )}
          </div>
        </section>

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

        {services.length > 0 && (
          <section className="services">
            <div className="wrap">
              <ul>
                {services.map((s) => <li key={s}><Icon name={serviceIcon(s)} />{s}</li>)}
              </ul>
            </div>
          </section>
        )}

        <section id="questions">
          <JsonLd data={faqJsonLd(questions)} />
          <div className="wrap faq">
            <div>
              <h2>Questions, answered</h2>
              {whatsapp && <a href={whatsapp} className="btn">Message us <Icon name="arrow" /></a>}
            </div>
            <div>
              {questions.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}<Icon name="plus" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="follow">
          <div className="wrap">
            <div className="panel">
              <Petal n={2} />
              <Petal n={3} />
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
    </main>
  );
}
