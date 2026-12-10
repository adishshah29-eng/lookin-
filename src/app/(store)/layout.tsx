import { Analytics } from "@vercel/analytics/next";
import Image from "next/image";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { getPosts } from "@/lib/posts";
import { ordersOpen } from "@/lib/server";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { cartData, getShop, siteUrl } from "@/lib/shop";
import { CartButton } from "./cart/drawer";
import { Consent, ConsentLink } from "./consent";
import { JsonLd } from "./parts";
import "./store.css";

const LINKS = [
  ["/#new", "New arrivals"],
  ["/shop", "Shop"],
  ["/blog", "Blog"],
  ["/#categories", "Categories"],
  ["/#fabric", "Fabric guide"],
  ["/#questions", "Questions"],
];

const POLICIES = [
  ["terms", "Terms"],
  ["privacy", "Privacy"],
  ["refund-exchange", "Exchange and refunds"],
  ["shipping", "Shipping"],
];

/** Header and footer for every shop page. */
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [shop, posts] = await Promise.all([getShop(), getPosts()]);
  const { settings, categories } = shop;
  const name: string = settings.shop_name;
  // the home page's services bar already says these, so an announcement repeating them stays hidden
  const announcement = /exchange|\bcod\b|cash on delivery/i.test(settings.announcement_text) ? "" : settings.announcement_text;
  // a link appears only when there is something behind it
  const links = LINKS.filter(([href]) =>
    (href !== "/#categories" || categories.some((c) => c.show_on_home)) && (href !== "/blog" || posts.length > 0));

  return (
    <>
      <JsonLd data={organizationJsonLd(settings, siteUrl)} />
      <JsonLd data={websiteJsonLd(name, siteUrl)} />
      <a href="#content" className="skip">Skip to content</a>
      {announcement && <p className="ann">{announcement}</p>}

      <nav aria-label="Main">
        <div className="wrap bar">
          {/* only the LOOK IN® lettering cut from the client's logo: the yellow box clashes with the site */}
          <Link href="/" className="logo"><Image src="/images/logo-wordmark.png" alt={name} width={1224} height={384} priority /></Link>
          <ul>
            {links.map(([href, text]) => <li key={href}><Link href={href}>{text}</Link></li>)}
          </ul>
          {ordersOpen() && <CartButton data={cartData(shop)} />}
        </div>
      </nav>

      <div id="content" tabIndex={-1}>{children}</div>

      <footer>
        <div className="wrap">
          <div className="cols">
            <div>
              {/* the LOOK IN® lettering from the client's logo, as in the header */}
              <Image className="logo" src="/images/logo-wordmark.png" alt={name} width={1224} height={384} />
              <address>
                {[settings.shop_address || BUSINESS.address, settings.contact_phone, settings.contact_email]
                  .filter(Boolean)
                  .map((line) => <div key={line}>{line}</div>)}
              </address>
            </div>
            <div>
              <h2>Categories</h2>
              {categories.map((c) => <Link href={`/category/${c.slug}`} key={c.id}>{c.name}</Link>)}
            </div>
            <div>
              <h2>Shop</h2>
              {links.filter(([href]) => href !== "/#questions" && href !== "/blog").map(([href, text]) => <Link href={href} key={href}>{text}</Link>)}
              <Link href="/size-guide">Size guide</Link>
              {posts.length > 0 && <Link href="/blog">Kurti guides</Link>}
            </div>
            <div>
              <h2>Help</h2>
              <Link href="/#questions">Questions</Link>
              {ordersOpen() && <Link href="/track">Track your order</Link>}
              <Link href="/about">About us</Link>
              <Link href="/contact">Contact</Link>
            </div>
          </div>
          <div className="legal">
            <p>© 2026 {name} · {BUSINESS.tradeName} (Proprietor: {BUSINESS.proprietor}) · GSTIN {BUSINESS.gstin}</p>
            <ul>
              {POLICIES.map(([page, text]) => <li key={page}><Link href={`/policies/${page}`}>{text}</Link></li>)}
              <li><ConsentLink /></li>
            </ul>
          </div>
        </div>
      </footer>
      {/* page views on the shop only, never the admin; no cookies, counts only on Vercel */}
      <Analytics />
      {/* Google and Meta tags, only after the visitor accepts */}
      <Consent />
    </>
  );
}
