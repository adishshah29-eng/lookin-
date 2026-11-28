import Image from "next/image";
import { SAMPLE_PRODUCTS } from "@/lib/samples";
import { getShop, imageUrl } from "@/lib/shop";
import "./sutar.css";
import { SutarEffects } from "./sutar-effects";

// AI-generated stand-ins in public/images: replace with Look In's own photos before launch.
const CATEGORY_ART: Record<string, string> = {
  anarkali: "/images/studio-maroon.webp",
  straight: "/images/studio-mustard.webp",
  "a-line": "/images/studio-indigo.webp",
};

// General facts about common kurti fabrics, not a statement of what the shop stocks.
const FABRICS = [
  ["Cotton", "Breathes well, easy for every day"],
  ["Rayon", "Soft, with a fluid drape"],
  ["Silk blend", "A gentle sheen for festive wear"],
  ["Georgette", "Light and flowing"],
];

// hidden for now: set to true to bring the lookbook and its links back
const SHOW_LOOKBOOK = false;

const STEPS = [
  ["1", "Pick your size"],
  ["2", "Pay online or on delivery*"],
  ["3", "Track your order"],
];

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

function Photo({ path, alt, sizes }: { path?: string; alt: string; sizes: string }) {
  if (!path) return <span className="noimg">{alt}</span>;
  // bundled artwork starts with "/"; product photos live in Supabase Storage
  const src = path.startsWith("/") ? path : imageUrl(path);
  return <Image src={src} alt={alt} width={900} height={1200} sizes={sizes} />;
}

export default async function Home() {
  const { settings, categories, products } = await getShop();

  const samples = process.env.NODE_ENV === "development" && products.length === 0;
  const newIn = samples ? SAMPLE_PRODUCTS : products;
  const featured = categories.filter((c) => c.show_on_home).slice(0, 3);

  const name: string = settings.shop_name;
  const ticker = String(settings.announcement_text).split("·").map((t) => t.trim()).filter(Boolean);
  // repeat short lists so the scrolling bar has no gap
  const track = ticker.length ? Array.from({ length: Math.max(ticker.length, 6) }, (_, i) => ticker[i % ticker.length]) : [];
  const services = (settings.service_strip as string[]).filter(Boolean);

  const digits = String(settings.whatsapp_number).replace(/\D/g, "");
  const whatsapp = digits ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}` : null;
  const instagram = String(settings.instagram_url).startsWith("https://") ? settings.instagram_url : null;

  // links point at sections of this page until the shop, product and policy pages exist
  return (
    <>
      {track.length > 0 && (
        <div className="ann">
          <p className="sr-only">{ticker.join(". ")}</p>
          <div className="row" aria-hidden="true">
            {[0, 1].map((copy) => (
              <div className="tk" key={copy}>
                {track.map((t, i) => [<span key={`t${i}`}>{t}</span>, <i key={`s${i}`}>/</i>])}
              </div>
            ))}
          </div>
        </div>
      )}

      <nav>
        <div className="wrap bar">
          <ul>
            {featured.map((c) => (
              <li key={c.id}><a href="#cats">{c.name}</a></li>
            ))}
            {SHOW_LOOKBOOK && <li><a href="#look">Lookbook</a></li>}
            <li className="phone"><a href="#shop">Shop</a></li>
          </ul>
          <div className="mk">{name.toUpperCase()}</div>
          <div className="util">
            <p>Bag (0)</p>
          </div>
        </div>
      </nav>

      {/* 1 · hero: the model stands in front of the wordmark */}
      <header id="hero">
        <div className="wrap" style={{ width: "100%" }}>
          <div className="tl hv" id="h1">
            <p>Colour<br />that moves<br />with you.</p>
            <div className="rule"></div>
          </div>

          <div className="stage">
            <h1 className="word back"><b>{name.toUpperCase()}</b></h1>
            <Image
              className="model hv"
              id="hm"
              src="/images/hero-model.webp"
              alt="Woman walking in a rani pink straight kurta with cream trousers"
              width={576}
              height={1505}
              sizes="260px"
              preload
            />
          </div>

          <div className="br hv" id="h2">
            <p>Kurtis &amp;<br />kurta sets<br />New in</p>
          </div>

          <div className="acts hv" id="h3">
            <a href="#shop" className="btn"><span>Shop the collection</span></a>
            <a href="#season" className="btn-line">Explore the looks</a>
          </div>
        </div>
      </header>

      {/* 2 · categories */}
      {featured.length > 0 && (
        <section id="cats">
          <div className="wrap row">
            {featured.map((c) => {
              const photo = products.find((p) => p.category_id === c.id)?.product_images[0]?.storage_path
                ?? CATEGORY_ART[c.slug];
              return (
                <a href="#shop" className="rv" key={c.id}>
                  {photo && <div className="ph"><Photo path={photo} alt="" sizes="104px" /></div>}
                  <div>
                    <h3>{c.name}</h3>
                    <span className="go">Shop {c.name} <i>→</i></span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* 3 · season split */}
      <section id="season">
        <div className="grid">
          <div className="copy">
            <div className="kick lbl rv">New season</div>
            <h2 className="rv">Rooted<br />in colour</h2>
            <p className="rv">Prints, solids and festive shades. Find the kurti that feels like you, for work days and celebrations.</p>
            <a href="#shop" className="btn rv"><span>Explore the collection</span></a>
          </div>
          <div className="shot">
            <Image src="/images/block-print-hd.webp" alt="Woman in an ivory and rust block-printed kurta" width={1024} height={1536} sizes="(max-width: 860px) 340px, 440px" quality={90} />
          </div>
        </div>
      </section>

      {/* 4 · service row */}
      {services.length > 0 && (
        <section id="svc">
          <div className="wrap row">
            {services.map((s) => (
              <div className="rv" key={s}><h4>{s}</h4></div>
            ))}
          </div>
        </section>
      )}

      {/* 5 · new in */}
      <section id="shop">
        <div className="wrap">
          <div className="hd">
            <h2 className="rv">New in</h2>
            {samples && <p>Sample items, visible only on your computer. Add products to replace them.</p>}
          </div>
          {newIn.length === 0 ? (
            <p className="empty">New styles are coming soon.</p>
          ) : (
            <div className="grid">
              {newIn.map((p) => (
                <article className="card rv" key={p.id}>
                  <div className="ph">
                    <Photo
                      path={p.product_images[0]?.storage_path}
                      alt={p.product_images[0]?.alt || [p.name, p.colour_name].filter(Boolean).join(", ")}
                      sizes="(max-width: 1000px) 50vw, 25vw"
                    />
                    {p.product_variants.every((v) => v.stock === 0) && <span className="off">Sold out</span>}
                  </div>
                  <div className="meta">
                    <div>
                      <div className="nm">{p.name}</div>
                      {p.colour_name && (
                        <div className="ct">
                          {p.colour_hex && <i style={{ background: p.colour_hex }} />}
                          {p.colour_name}
                        </div>
                      )}
                    </div>
                    <div className="pr">
                      {p.compare_at_price && <s>{rupees(p.compare_at_price)}</s>}
                      {rupees(p.price)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6 · lookbook */}
      {SHOW_LOOKBOOK && (
      <section id="look">
        <div className="wrap">
          <div className="lhd">
            <div>
              <div className="lbl rv" style={{ marginBottom: "14px", color: "var(--mid)" }}>Lookbook</div>
              <h2 className="rv">Everyday<br />colour</h2>
            </div>
            <p className="rv">Three ways to wear it: an easy printed kurta, bright shades side by side, a deep maroon flare for the evening.</p>
          </div>
          <div className="lgrid">
            <figure className="lg-a rv" data-scrub="" data-speed="0.06">
              <div className="ph"><Image src="/images/block-print-hd.webp" alt="Ivory and rust block-printed straight kurta" width={1024} height={1536} sizes="(max-width: 820px) 100vw, 42vw" /></div>
              <figcaption><span>01</span> Block print, straight cut</figcaption>
            </figure>
            <figure className="lg-b rv" data-scrub="" data-speed="0.13">
              <div className="ph"><Image src="/images/two-women.webp" alt="Two women talking, in a teal kurta and a coral kurta set" width={1536} height={1024} sizes="(max-width: 820px) 100vw, 58vw" /></div>
              <figcaption><span>02</span> Teal kurta, coral set</figcaption>
            </figure>
            <figure className="lg-c rv" data-scrub="" data-speed="0.03">
              <div className="ph"><Image src="/images/studio-maroon.webp" alt="Maroon anarkali kurta with a printed border" width={572} height={762} sizes="(max-width: 820px) 100vw, 42vw" /></div>
              <figcaption><span>03</span> Maroon anarkali</figcaption>
            </figure>
          </div>
        </div>
      </section>
      )}

      {/* 7 · fabrics */}
      <section id="cloth">
        <div className="cgrid">
          <div className="ccopy">
            <div className="lbl rv" style={{ marginBottom: "16px", color: "var(--mid)" }}>Fabric guide</div>
            <h2 className="rv">Know your<br />fabric.</h2>
            <p className="rv">The fabric decides how a kurti feels by evening. A quick guide to help you choose.</p>
            <dl className="rv">
              {FABRICS.map(([fabric, feel]) => (
                <div key={fabric}><dt>{fabric}</dt><dd>{feel}</dd></div>
              ))}
            </dl>
          </div>
          <figure className="cshot rv">
            <Image src="/images/fabric-stack.webp" alt="Stack of folded block-printed fabrics in mustard, maroon, indigo and emerald" fill sizes="(max-width: 820px) 100vw, 50vw" />
          </figure>
        </div>
      </section>

      {/* 8 · ordering */}
      <section id="atelier">
        <div className="agrid">
          <figure className="ashot rv" data-speed="0.05">
            <Image src="/images/order-packing.webp" alt="Hands wrapping a folded kurti in paper for delivery" width={1536} height={1024} sizes="(max-width: 820px) 100vw, 52vw" />
          </figure>
          <div className="acopy">
            <div className="lbl rv" style={{ marginBottom: "16px", color: "rgba(239,237,232,.6)" }}>Ordering</div>
            <h2 className="rv">Packed by<br />our own hands.</h2>
            <p className="rv">Every order is packed at Look In. Questions about size or delivery? Message us.</p>
            <div className="acount rv">
              {STEPS.map(([number, step]) => (
                <div key={number}><b>{number}</b><span>{step}</span></div>
              ))}
            </div>
            {settings.cod_enabled && <p className="rv" style={{ marginTop: "18px", fontSize: "12px" }}>*Cash on delivery on selected styles.</p>}
          </div>
        </div>
      </section>

      {/* 9 · stay in touch (the original's email signup; there is no mailing list in v1) */}
      <section id="signup">
        <div className="wrap">
          <h2 className="rv">See it first.</h2>
          <p className="rv">
            {whatsapp || instagram ? "Follow Look In for new styles, or ask us anything." : "New styles appear here first."}
          </p>
          <div className="row rv">
            {whatsapp && <a className="btn" href={whatsapp}><span>WhatsApp</span></a>}
            {instagram && <a className="btn" href={instagram}><span>Instagram</span></a>}
            {!whatsapp && !instagram && <a className="btn" href="#shop"><span>See what&rsquo;s new</span></a>}
          </div>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <div className="cols">
            <div>
              <div className="mk">{name.toUpperCase()}</div>
              <address>
                {[settings.shop_address, settings.contact_phone, settings.contact_email]
                  .filter(Boolean)
                  .map((line) => <div key={line}>{line}</div>)}
              </address>
            </div>
            <div>
              <h4>Shop</h4>
              {categories.map((c) => <a href="#shop" key={c.id}>{c.name}</a>)}
            </div>
            <div>
              <h4>Explore</h4>
              <a href="#season">New season</a>
              {SHOW_LOOKBOOK && <a href="#look">Lookbook</a>}
              <a href="#cloth">Fabric guide</a>
              <a href="#atelier">Ordering</a>
            </div>
          </div>
          <div className="legal">
            <span>© 2026 {name}</span>
          </div>
        </div>
      </footer>
      <SutarEffects />
    </>
  );
}
