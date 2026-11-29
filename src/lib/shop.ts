import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";

// Public reads only: the anon key, limited by Row Level Security.
const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });

export const imageUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

/** Everything the home page and the site frame need. Admin saves call updateTag("shop"). */
export async function getShop() {
  "use cache";
  cacheTag("shop");
  cacheLife("minutes"); // also picks up edits made straight in the Supabase dashboard

  const client = db();
  const [settings, categories, products] = await Promise.all([
    client.from("settings").select("*").single(),
    client.from("categories").select("id, name, slug, show_on_home").order("position"),
    client
      .from("products")
      .select("id, name, category_id, colour_name, colour_hex, price, compare_at_price, product_images(storage_path, alt, position), product_variants(stock)")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .order("position", { referencedTable: "product_images" })
      .limit(8),
  ]);

  // fail loudly: Next keeps serving the last good page instead of caching an empty shop
  const error = settings.error ?? categories.error ?? products.error;
  if (error) throw new Error(`Could not load the shop: ${error.message}`);

  return { settings: settings.data!, categories: categories.data!, products: products.data! };
}
