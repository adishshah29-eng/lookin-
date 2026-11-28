import Image from "next/image";
import { SAMPLE_PRODUCTS } from "@/lib/samples";
import { getShop, imageUrl } from "@/lib/shop";
import "./home.css";

// hero collage, left to right; each label is the photo that belongs in that tile
const HERO_COLUMNS = [
  ["Kurta, waist up", "Fabric close-up"],
  ["Festive kurta, full length"],
  ["Everyday kurta, full length"],
  ["Kurta set, full length"],
  ["Kurta, side view", "Neckline close-up"],
];

// shortcut: reference photos with no confirmed permission, so development only; swap for Look In's own.
const ref = (file: string) => (process.env.NODE_ENV === "development" ? `/images/ref/${file}.webp` : undefined);
const REF_ART: Record<string, string | undefined> = {
  "Kurta, waist up": ref("red"),
  "Festive kurta, full length": ref("festive-navy"),
  "Everyday kurta, full length": ref("indigo"),
  "Kurta set, full length": ref("mustard"),
  "Kurta, side view": ref("maroon"),
  anarkali: ref("maroon"),
  straight: ref("mustard"),
  "a-line": ref("indigo"),
};

// General facts about common kurti fabrics, not a statement of what the shop stocks.
const FABRICS = [
  ["Cotton", "Breathes well, easy for every day"],
  ["Rayon", "Soft, with a fluid drape"],
  ["Silk blend", "A gentle sheen for festive wear"],
  ["Georgette", "Light and flowing"],
];

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

/** A bundled or Supabase Storage photo, or a labelled placeholder until there is one. */
function Photo({ path, label, sizes = "100vw" }: { path?: string; label: string; sizes?: string }) {
  return (
    <span className="tile">
      {path ? (
        <Image src={path.startsWith("/") ? path : imageUrl(path)} alt={label} fill sizes={sizes} />
      ) : (
        <span className="blank" role="img" aria-label={`Photo to come: ${label}`}>{label}</span>
      )}
    </span>
  );
}

export default async function Home() {
  const { settings, categories, products } = await getShop();

  const samples = process.env.NODE_ENV === "development" && products.length === 0;
  const newIn = samples ? SAMPLE_PRODUCTS : products;
  const featured = categories.filter((c) => c.show_on_home).slice(0, 3);
  const newest = newIn[0];

  const name: string = settings.shop_name;
  const services = (settings.service_strip as string[]).filter(Boolean);

  const digits = String(settings.whatsapp_number).replace(/\D/g, "");
  const whatsapp = digits ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` : null;
  const instagram = String(settings.instagram_url).startsWith("https://") ? settings.instagram_url : null;

  const cod: boolean = settings.cod_enabled;
  const questions = [
    ["How can I pay?", `Online by UPI, card or netbanking${cod ? ", or cash on delivery on selected styles" : ""}.`],
    ...(cod ? [["Is cash on delivery available?", "On selected styles. Each kurti says whether you can pay on delivery."]] : []),
    ...(settings.exchange_policy ? [["Can I exchange the size?", settings.exchange_policy]] : []),
    ["Do I need an account to order?", "No. You can order as a guest."],
  ];

  // links point at sections of this page until the shop, product and policy pages exist
  const links = [
    ["#new", "New arrivals"],
    ...(featured.length ? [["#categories", "Categories"]] : []),
    ["#fabric", "Fabric guide"],
    ["#questions", "Questions"],
  ];

  // repeat short lists whole, so the scrolling strip has no gap
  const strip = categories.length
    ? Array.from({ length: Math.ceil(10 / categories.length) }, () => categories.map((c) => c.name)).flat()
    : [];

  return (
    <>
      {settings.announcement_text && <p className="ann">{settings.announcement_text}</p>}

      <nav aria-label="Main">
        <div className="wrap bar">
          <a href="#top" className="mark">{name.toUpperCase()}</a>
          <ul>
            {links.map(([href, text]) => <li key={href}><a href={href}>{text}</a></li>)}
          </ul>
          <p className="bag">Bag (0)</p>
        </div>
      </nav>

      <main id="top">
        <header className="hero">
          <div className="wrap">
            <h1 className="rise">Kurtis for every day and every celebration</h1>
            <p className="rise">Easy cottons for work days, richer pieces for festive ones.</p>
            <a href="#new" className="btn rise">Shop new arrivals <i aria-hidden="true">→</i></a>
            <div className="collage">
              {HERO_COLUMNS.map((column) => (
                <div className="col rise" key={column[0]}>
                  {column.map((label) => (
                    <Photo key={label} path={REF_ART[label]} label={label} sizes="(max-width: 700px) 33vw, 20vw" />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </header>

        {strip.length > 0 && (
          <div className="strip">
            <p className="sr-only">Categories: {categories.map((c) => c.name).join(", ")}</p>
            <div className="run" aria-hidden="true">
              {[0, 1].map((copy) => (
                <div className="tk" key={copy}>
                  {strip.map((t, i) => <span key={i}>{t}<i>✳</i></span>)}
                </div>
              ))}
            </div>
            <label className="pause"><input type="checkbox" />Pause</label>
          </div>
        )}

        {featured.length > 0 && (
          <section id="categories">
            <div className="wrap bento">
              {featured.map((c) => (
                <a href="#new" className="cat" key={c.id}>
                  <Photo
                    path={products.find((p) => p.category_id === c.id)?.product_images[0]?.storage_path ?? REF_ART[c.slug]}
                    label={`${c.name} kurtis`}
                    sizes="(max-width: 820px) 100vw, 50vw"
                  />
                  <span className="name"><b>{c.name}</b><span>Shop now <i aria-hidden="true">→</i></span></span>
                </a>
              ))}
            </div>
          </section>
        )}

        <section id="new">
          <div className="wrap">
            <div className="head">
              <span className="pill">New arrivals</span>
              <h2>The latest kurtis</h2>
              {samples && <p>Sample items, visible only on your computer. Add products to replace them.</p>}
              {newIn.length === 0 && <p>New styles are coming soon.</p>}
            </div>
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
          </div>
        </section>

        <section id="ordering">
          <div className="wrap stories">
            <div className="wide"><Photo label="Packing an order" sizes="(max-width: 820px) 100vw, 66vw" /></div>
            <div className="panel dark">
              <h2>Packed by our own hands</h2>
              <p>Every order is packed at {name}.</p>
              <ol>
                <li>Pick your size</li>
                <li>{cod ? "Pay online or on delivery*" : "Pay online"}</li>
                <li>Track your order</li>
              </ol>
              {cod && <p className="note">*Cash on delivery on selected styles.</p>}
            </div>
          </div>
        </section>

        <section id="fabric">
          <div className="wrap stories">
            <Photo label="Folded fabrics" sizes="(max-width: 820px) 100vw, 33vw" />
            <div className="panel mint">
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

        {newest && (
          <section className="feature">
            <div className="wrap">
              <div className="head">
                <span className="pill">Featured piece</span>
                <h2>Newest in the shop</h2>
              </div>
              <div className="pair">
                <div className="info">
                  <h3>{newest.name}</h3>
                  {newest.colour_name && <p>{newest.colour_name}</p>}
                  <p className="price">{rupees(newest.price)}</p>
                  <a href={whatsapp ?? "#new"} className="btn light">
                    {whatsapp ? "Ask on WhatsApp" : "See new arrivals"} <i aria-hidden="true">→</i>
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
            <ul className="wrap">
              {services.map((s) => <li key={s}><i aria-hidden="true">✳</i>{s}</li>)}
            </ul>
          </section>
        )}

        <section id="questions">
          <div className="wrap faq">
            <div>
              <span className="pill">Need help?</span>
              <h2>Questions, answered</h2>
              {whatsapp && <a href={whatsapp} className="btn">Message us <i aria-hidden="true">→</i></a>}
            </div>
            <div>
              {questions.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="follow">
          <div className="wrap">
            <div className="panel">
              <h2>See it first</h2>
              <p>{whatsapp || instagram ? `Follow ${name} for new styles, or ask us anything.` : "New styles appear here first."}</p>
              <div className="buttons">
                {whatsapp && <a className="btn" href={whatsapp}>WhatsApp <i aria-hidden="true">→</i></a>}
                {instagram && <a className="btn" href={instagram}>Instagram <i aria-hidden="true">→</i></a>}
                {!whatsapp && !instagram && <a className="btn" href="#new">See what&rsquo;s new <i aria-hidden="true">→</i></a>}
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
