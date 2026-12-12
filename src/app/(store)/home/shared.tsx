// Sections of the homepage.
import Link from "next/link";
import { faqJsonLd } from "@/lib/seo";
import { Icon, serviceIcon } from "../icons";
import { JsonLd, Petal, ProductCard, Rule, Soon } from "../parts";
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
