import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { rupees, type CartVariant, type Rules } from "./cart";
import type { Category, Product } from "./catalogue";

export { rupees };

// Public reads only: the anon key, limited by Row Level Security.
const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

export const imageUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;

/** The site's own address: Vercel names the live one itself, elsewhere it comes from .env. */
export const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const photoSrc = (path: string) => (path.startsWith("/") ? path : imageUrl(path));

/** Everything the shop's pages need. Admin saves call updateTag("shop"). */
export async function getShop() {
  "use cache";
  cacheTag("shop");
  cacheLife("minutes"); // also picks up edits made straight in the Supabase dashboard

  const client = db();
  // shortcut: every product in one cached read, fine for a few hundred; page the query beyond that
  const [settings, categories, products] = await Promise.all([
    client.from("settings").select("*").single(),
    client.from("categories").select("id, name, slug, show_on_home").order("position"),
    client
      .from("products")
      .select("id, slug, name, description, fabric, care, fit_notes, category_id, colour_name, colour_hex, price, compare_at_price, size_chart, cod_available, updated_at, product_images(storage_path, alt, position), product_variants(id, size, stock, position)")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .order("position", { referencedTable: "product_images" })
      .order("position", { referencedTable: "product_variants" }),
  ]);

  // fail loudly: Next keeps serving the last good page instead of caching an empty shop
  const error = settings.error ?? categories.error ?? products.error;
  if (error) throw new Error(`Could not load the shop: ${error.message}`);

  return {
    settings: settings.data!,
    categories: categories.data! as Category[],
    products: products.data! as unknown as Product[],
  };
}

/** What the cart in the browser needs to show prices and stock. A preview: checkout asks the database again. */
// shortcut: every size of every product goes to the page, fine for a few hundred; fetch only the cart's sizes beyond that
export function cartData({ products, settings }: Awaited<ReturnType<typeof getShop>>) {
  const variants: Record<string, CartVariant> = Object.fromEntries(
    products.flatMap((p) =>
      p.product_variants.map((v) => [v.id, {
        productId: p.id, name: p.name, slug: p.slug, size: v.size, colour: p.colour_name, stock: v.stock,
        price: p.price, cod: p.cod_available,
        photo: p.product_images[0] ? photoSrc(p.product_images[0].storage_path) : null,
      }]),
    ),
  );
  const rules: Rules = {
    shippingFee: settings.shipping_fee,
    freeShippingThreshold: settings.free_shipping_threshold,
    codEnabled: settings.cod_enabled,
    stateFees: settings.state_fees as Record<string, number>,
  };
  return { variants, rules };
}
