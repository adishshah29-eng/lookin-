import Image from "next/image";
import { preload } from "react-dom";
import { SAMPLE_PRODUCTS } from "@/lib/samples";
import { getShop, imageUrl, rupees } from "@/lib/shop";
import { Depth } from "./depth";
import { CategoryIcon, Icon, serviceIcon } from "./icons";
import "./home.css";

// General facts about common kurti fabrics, not a statement of what the shop stocks.
const FABRICS = [
  ["Cotton", "Breathes well, easy for every day"],
  ["Rayon", "Soft, with a fluid drape"],
  ["Silk blend", "A gentle sheen for festive wear"],
  ["Georgette", "Light and flowing"],
];

// The hero's five columns of cards, left to right; each label is the photo that belongs in that card.
// shortcut: these pictures are not Look In's kurtis and have no confirmed permission, so development only.
const dev = (file: string) => (process.env.NODE_ENV === "development" ? `/images/ref/${file}.webp` : undefined);
const HERO_COLUMNS = [
  [["Kurta, waist up", dev("hero-maroon")], ["Fabric close-up", dev("hero-maroon-fabric")]],
  [["Festive kurta, full length", dev("festive-navy")]],
  [["Everyday kurta, full length", dev("hero-floral")]],
  [["Kurta set, full length", dev("mustard")]],
  [["Kurta, side view", dev("hero-green")], ["Neckline close-up", dev("hero-cream-fabric")]],
] as const;

const Rule = () => <div className="rule" aria-hidden="true"><i /></div>;
// the flowers and petals cut from the hero artwork, with their pixel sizes
const PETALS = [[167, 98], [230, 88], [194, 132]];
const Petal = ({ n, eager }: { n: number; eager?: boolean }) => (
  <Image src={`/images/petal-${n}.webp`} alt="" width={PETALS[n - 1][0]} height={PETALS[n - 1][1]} loading={eager ? "eager" : undefined} />
);
const Bloom = ({ file, width, height, className }: { file: string; width: number; height: number; className: string }) => (
  <Image src={`/images/${file}.webp`} alt="" width={width} height={height} className={className} loading="eager" />
);
const petals = (list: number[]) => list.map((n, i) => <Petal key={i} n={n} eager />);

/** A bundled or Supabase Storage photo, or a labelled placeholder until there is one. */
function Photo({ path, label, sizes = "100vw", eager }: { path?: string; label: string; sizes?: string; eager?: boolean }) {
  return (
    <span className="tile">
      {path ? (
        <Image src={path.startsWith("/") ? path : imageUrl(path)} alt={label} fill sizes={sizes}
          loading={eager ? "eager" : undefined} fetchPriority={eager ? "high" : undefined} />
      ) : (
        <span className="blank" role="img" aria-label={`Photo to come: ${label}`}>{label}</span>
      )}
    </span>
  );
}

export default async function Home() {
  preload("/images/silk.webp", { as: "image", fetchPriority: "high" });
  const { settings, categories, products } = await getShop();

  const samples = process.env.NODE_ENV === "development" && products.length === 0;
  const newIn = samples ? SAMPLE_PRODUCTS : products;
  const featured = categories.filter((c) => c.show_on_home).slice(0, 3);
  const newest = newIn[0];

  const name: string = settings.shop_name;

  const digits = String(settings.whatsapp_number).replace(/\D/g, "");
  const whatsapp = digits ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` : null;
  const instagram = String(settings.instagram_url).startsWith("https://") ? settings.instagram_url : null;

  // Only promise what works today. shortcut: drop the "track" filter when /track exists (M5).
  const services = (settings.service_strip as string[]).filter(
    (s) => s && !/track/i.test(s) && (whatsapp || !/whatsapp/i.test(s)),
  );
  // the services bar already says these, so an announcement repeating them stays hidden
  const announcement = /exchange|\bcod\b|cash on delivery/i.test(settings.announcement_text) ? "" : settings.announcement_text;
  const exchange = /^\s*\[placeholder\]/i.test(settings.exchange_policy) ? "" : settings.exchange_policy;

  const cod: boolean = settings.cod_enabled;
  const questions = [
    ...(cod ? [["Is cash on delivery available?", "On selected styles. Each kurti says whether you can pay on delivery."]] : []),
    ...(exchange ? [["Can I exchange the size?", exchange]] : []),
    ["Do I need an account to order?", "No. You can order as a guest."],
  ];

  // links point at sections of this page until the shop, product and policy pages exist
  const links = [
    ["#new", "New arrivals"],
    ...(featured.length ? [["#categories", "Categories"]] : []),
    ["#fabric", "Fabric guide"],
    ["#questions", "Questions"],
  ];

  return (
    <>
      <a href="#top" className="skip">Skip to content</a>
      {announcement && <p className="ann">{announcement}</p>}

      <nav aria-label="Main">
        <div className="wrap bar">
          <a href="#top" className="mark">{name.toUpperCase()}</a>
          <ul>
            {links.map(([href, text]) => <li key={href}><a href={href}>{text}</a></li>)}
          </ul>
        </div>
      </nav>

      <main id="top" tabIndex={-1}>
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
                {column.map(([label, path]) =>
                  <Photo key={label} path={path} label={label} sizes="(max-width: 700px) 33vw, 20vw" eager />)}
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
              <div className="soon">
                <Petal n={1} />
                <Petal n={3} />
                <Icon name="lotus" />
                <h3>New styles are coming soon</h3>
                <p>Check back for the first collection.</p>
              </div>
            ) : (
              <div className="cards">
                {newIn.map((p) => (
                  <article className="card" key={p.id}>
                    <Photo
                      path={p.product_images[0]?.storage_path}
                      label={p.product_images[0]?.alt || [p.name, p.colour_name].filter(Boolean).join(", ")}
                      sizes="(max-width: 1000px) 50vw, 25vw"
                    />
                    {p.product_variants.every((v) => v.stock === 0) && <span className="off">Sold out</span>}
                    <div className="meta">
                      <h3>{p.name}</h3>
                      <p className="price">
                        {rupees(p.price)}
                        {p.compare_at_price && <s>{rupees(p.compare_at_price)}</s>}
                      </p>
                      {p.colour_name && (
                        <p className="colour">
                          {p.colour_hex && <i style={{ background: p.colour_hex }} />}
                          {p.colour_name}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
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
                  <a href="#new" className="cat" key={c.id}>
                    <Petal n={1} />
                    <CategoryIcon slug={c.slug} />
                    <b>{c.name}</b>
                    <Petal n={2} />
                    <Petal n={3} />
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="ordering">
          <div className="wrap stories">
            <div className="wide"><Photo label="Packing an order" sizes="(max-width: 820px) 100vw, 66vw" /></div>
            <div className="panel deep">
              <h2>Packed by our own hands</h2>
              <p>Every order is packed at {name}.</p>
            </div>
          </div>
        </section>

        <section id="fabric">
          <div className="wrap stories">
            <Photo label="Folded fabrics" sizes="(max-width: 820px) 100vw, 33vw" />
            <div className="panel">
              <h2>Know your fabric</h2>
              <p>The fabric decides how a kurti feels by evening.</p>
              <dl>
                {FABRICS.map(([fabric, feel]) => (
                  <div key={fabric}><dt>{fabric}</dt><dd>{feel}</dd></div>
                ))}
              </dl>
            </div>
            <Photo label="Print close-up" sizes="(max-width: 820px) 100vw, 33vw" />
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
                  <a href={whatsapp ?? "#new"} className="btn">
                    {whatsapp ? "Ask on WhatsApp" : "See new arrivals"} <Icon name="arrow" />
                  </a>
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

      <footer>
        <div className="wrap">
          <div className="cols">
            <div>
              <p className="mark">{name.toUpperCase()}</p>
              <p className="tagline">Timeless Elegance. Always You.</p>
              <address>
                {[settings.shop_address, settings.contact_phone, settings.contact_email]
                  .filter(Boolean)
                  .map((line) => <div key={line}>{line}</div>)}
              </address>
            </div>
            <div>
              <h2>Categories</h2>
              {categories.map((c) => <a href="#new" key={c.id}>{c.name}</a>)}
            </div>
            <div>
              <h2>Explore</h2>
              {links.map(([href, text]) => <a href={href} key={href}>{text}</a>)}
              <a href="#ordering">Ordering</a>
            </div>
          </div>
          <p className="legal">© 2026 {name}</p>
        </div>
      </footer>
    </>
  );
}
