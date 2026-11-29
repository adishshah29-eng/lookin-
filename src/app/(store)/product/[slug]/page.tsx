import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LOW_STOCK, published, shopHref, soldOut, whatsappLink } from "@/lib/catalogue";
import { ordersOpen } from "@/lib/server";
import { getShop, photoSrc, rupees, siteUrl } from "@/lib/shop";
import type { SizeChart } from "@/lib/product";
import { Icon, serviceIcon } from "../../icons";
import { Colour, liveServices, MoreKurtis, Photo, photoLabel, Price, SizeTable } from "../../parts";
import { Gallery } from "./gallery";
import { Sizes } from "./sizes";

async function find(params: PageProps<"/product/[slug]">["params"]) {
  const { slug } = await params;
  const shop = await getShop();
  return { ...shop, product: shop.products.find((p) => p.slug === slug) };
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { product } = await find(params);
  if (!product) return { title: "Kurti not found · Look In" };
  const title = `${product.name} · Look In`;
  const description = [product.colour_name, product.fabric, rupees(product.price)].filter(Boolean).join(" · ");
  const photo = product.product_images[0];
  return {
    title,
    description,
    // without a photo the shop's own share picture stays
    ...(photo && {
      openGraph: { title, description, siteName: "Look In", type: "website", images: [photoSrc(photo.storage_path)] },
    }),
  };
}

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <main className="product">
      <div className="wrap">
        <Suspense fallback={<p role="status" className="note">Loading the kurti…</p>}>
          <Details params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Details({ params }: { params: PageProps<"/product/[slug]">["params"] }) {
  const { settings, categories, products, product: p } = await find(params);
  if (!p) notFound();
  const whatsapp = whatsappLink(String(settings.whatsapp_number));
  // only promises that hold today, as on the home page
  const services = liveServices(settings.service_strip as string[], ordersOpen(), Boolean(whatsapp))
    .filter((s) => !/\bcod\b|cash on delivery/i.test(s) || (p.cod_available && settings.cod_enabled));

  const category = categories.find((c) => c.id === p.category_id);
  const chart = p.size_chart ?? (settings.size_chart as SizeChart);
  const exchange = published(settings.exchange_policy);
  const facts = [["Fabric", p.fabric], ["Care", p.care], ["Fit", p.fit_notes]].filter(([, value]) => value);
  const shots = p.product_images.map((i) => ({ src: photoSrc(i.storage_path), alt: photoLabel(p, i.alt) }));
  // what search engines read about the product
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || undefined,
    image: shots.length ? shots.map((s) => new URL(s.src, siteUrl).href) : undefined,
    color: p.colour_name || undefined,
    brand: { "@type": "Brand", name: settings.shop_name },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/product/${p.slug}`,
      price: (p.price / 100).toFixed(2),
      priceCurrency: "INR",
      availability: `https://schema.org/${soldOut(p) ? "OutOfStock" : "InStock"}`,
    },
  };

  return (
    <>
      {/* "<" is escaped so no product text can close the tag */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <Link className="back" href={category ? shopHref({ category: category.slug }) : "/shop"}>
        ← {category ? category.name : "All kurtis"}
      </Link>
      <div className="product-grid">
        {/* keys: moving between products starts the photos and size choice afresh */}
        {shots.length ? <Gallery key={p.id} shots={shots} /> : <div className="gallery empty"><Photo label={photoLabel(p)} /></div>}
        <div className="product-info">
          <h1>{p.name}</h1>
          <Price price={p.price} was={p.compare_at_price} />
          <Colour name={p.colour_name} hex={p.colour_hex} />
          {p.cod_available && settings.cod_enabled && <p className="badge">Cash on Delivery available</p>}
          <Sizes key={p.id} sizes={p.product_variants} lowStock={LOW_STOCK} canOrder={ordersOpen()}
            whatsapp={whatsapp}
            message={{ name: p.name, url: `${siteUrl}/product/${p.slug}` }}>
            <SizeTable chart={chart} />
          </Sizes>
          {services.length > 0 && (
            <ul className="promises">
              {services.map((s) => <li key={s}><Icon name={serviceIcon(s)} />{s}</li>)}
            </ul>
          )}
          {p.description && <><h2 className="about-kurti">About this kurti</h2><p className="description">{p.description}</p></>}
          {facts.length > 0 && (
            <dl>
              {facts.map(([term, value]) => (
                <div key={term}><dt>{term}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          )}
          <p className="note">
            {exchange && `${exchange} `}
            <Link href="/policies/refund-exchange" className="policy-link">Exchange and refund policy</Link>
          </p>
        </div>
      </div>
      <MoreKurtis products={products} exclude={p.id} categoryId={p.category_id} />
    </>
  );
}
