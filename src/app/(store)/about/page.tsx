import type { Metadata } from "next";
import Link from "next/link";
import { whatsappLink } from "@/lib/catalogue";
import { ordersOpen } from "@/lib/server";
import { getShop } from "@/lib/shop";
import { Icon, serviceIcon } from "../icons";
import { Banner, liveServices, MoreKurtis, Photo } from "../parts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("About · Look In", "About Look In, a shop that sells only kurtis: daily cottons and festive pieces.", "/about");

// shortcut: only what is known to be true; the shop's own story replaces this when the client sends it (ASK.md A6)
export default async function About() {
  const { settings, products } = await getShop();
  const name: string = settings.shop_name;
  const services = liveServices(settings.service_strip as string[], ordersOpen(), Boolean(whatsappLink(String(settings.whatsapp_number))), settings.cod_enabled);
  return (
    <main className="doc">
      <Banner title={`About ${name}`} line="Timeless Elegance. Always You." />
      <div className="wrap">
        <div className="about">
          {/* shortcut: an AI-made picture for the demo; a real photo of the shop replaces it */}
          <Photo path="/images/fabrics.webp" label="A stack of folded kurti fabrics" sizes="(max-width: 820px) 100vw, 45vw" />
          <div className="about-text">
            <h2>A shop for kurtis, and only kurtis</h2>
            <p>{name} sells kurtis: easy cottons for work days, richer pieces for festive ones.</p>
            <p>Choose a kurti, check your size against its size guide, and ask us if you are unsure.</p>
            {services.length > 0 && (
              <ul className="promises">
                {services.map((s) => <li key={s}><Icon name={serviceIcon(s)} />{s}</li>)}
              </ul>
            )}
            <div className="buttons">
              <Link href="/shop" className="btn">See all kurtis <Icon name="arrow" /></Link>
              <Link href="/contact" className="btn outline">Contact us</Link>
            </div>
          </div>
        </div>
        <MoreKurtis products={products} title="New in the shop" />
      </div>
    </main>
  );
}
