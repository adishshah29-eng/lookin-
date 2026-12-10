import { BUSINESS } from "@/lib/business";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LOW_STOCK, published, whatsappLink } from "@/lib/catalogue";
import { ordersOpen } from "@/lib/server";
import { breadcrumbJsonLd, categoryHeading, pageMeta, productDescription, productJsonLd } from "@/lib/seo";
import { getShop, photoSrc, siteUrl } from "@/lib/shop";
import type { SizeChart } from "@/lib/product";
import { Icon, serviceIcon } from "../../icons";
import { Colour, JsonLd, liveServices, MoreKurtis, Photo, photoLabel, Price, SizeTable } from "../../parts";
import { Gallery } from "./gallery";
import { Sizes } from "./sizes";

async function find(params: PageProps<"/product/[slug]">["params"]) {
  const { slug } = await params;
  const shop = await getShop();
  return { ...shop, product: shop.products.find((p) => p.slug === slug) };
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { product } = await find(params);
  if (!product) return { title: "Kurti not found · Look In", robots: { index: false } };
  const photo = product.product_images[0];
  return pageMeta(`${product.name} · Look In`, productDescription(product), `/product/${product.slug}`,
    photo && photoSrc(photo.storage_path));
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { settings, categories, products, product: p } = await find(params);
  if (!p) notFound();
  const whatsapp = whatsappLink(String(settings.whatsapp_number));
  // only promises that hold today, as on the home page
  const services = liveServices(settings.service_strip as string[], ordersOpen(), Boolean(whatsapp), p.cod_available && settings.cod_enabled);

  const category = categories.find((c) => c.id === p.category_id);
  const chart = p.size_chart ?? (settings.size_chart as SizeChart);
  const exchange = published(settings.exchange_policy);
  // shortcut: every kurti is taken as made in India; add a per-product field if an imported one is ever sold
  const facts = [["Fabric", p.fabric], ["Care", p.care], ["Fit", p.fit_notes], ["Country of origin", "India"], ["Sold by", BUSINESS.tradeName]]
    .filter(([, value]) => value);
  const shots = p.product_images.map((i) => ({ src: photoSrc(i.storage_path), alt: photoLabel(p, i.alt) }));
  const categoryPath = category && `/category/${category.slug}`;

  return (
    <main className="product">
      <div className="wrap">
        <JsonLd data={productJsonLd({ product: p, settings, category: category?.name, images: shots.map((s) => s.src), siteUrl })} />
        <JsonLd data={breadcrumbJsonLd([
          ["Home", "/"],
          category ? [categoryHeading(category.name), categoryPath!] : ["All kurtis", "/shop"],
          [p.name, `/product/${p.slug}`],
        ], siteUrl)} />
        <Link className="back" href={categoryPath ?? "/shop"}>
          ← {category ? category.name : "All kurtis"}
        </Link>
        <div className="product-grid">
          {/* keys: moving between products starts the photos and size choice afresh */}
          {shots.length ? <Gallery key={p.id} shots={shots} /> : <div className="gallery empty"><Photo label={photoLabel(p)} /></div>}
          <div className="product-info">
            <h1>{p.name}</h1>
            <Price price={p.price} was={p.compare_at_price} />
            <p className="tax">Inclusive of all taxes</p>
            <Colour name={p.colour_name} hex={p.colour_hex} />
            {p.cod_available && settings.cod_enabled && <p className="badge">Cash on Delivery available</p>}
            <Sizes key={p.id} sizes={p.product_variants} lowStock={LOW_STOCK} canOrder={ordersOpen()}
              whatsapp={whatsapp}
              item={{ id: p.id, name: p.name, price: p.price }}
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
      </div>
    </main>
  );
}
