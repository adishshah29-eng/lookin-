import { requireAdmin } from "@/lib/admin";
import { csv } from "@/lib/csv";

/** Every product as a spreadsheet file, with the stock of each size. */
export async function GET() {
  const db = await requireAdmin();
  const rows: (string | number)[][] = [["Name", "Web address", "Category", "Colour", "Price (₹)", "Compare-at price (₹)", "Cash on delivery", "Status", "Stock by size", "Total stock", "Fabric", "Care", "Fit notes", "Description"]];
  // Supabase returns at most 1000 rows a request, so read in pages
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("products")
      .select("name, slug, colour_name, price, compare_at_price, cod_available, is_active, fabric, care, fit_notes, description, categories(name), product_variants(size, stock, position)")
      .order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) return new Response(`Could not load the products: ${error.message}`, { status: 500 });
    for (const p of data) {
      const sizes = [...p.product_variants].sort((a, b) => a.position - b.position);
      rows.push([p.name, p.slug, (p.categories as unknown as { name: string } | null)?.name ?? "", p.colour_name, p.price / 100, p.compare_at_price ? p.compare_at_price / 100 : "",
        p.cod_available ? "Yes" : "No", p.is_active ? "Active" : "Draft", sizes.map((v) => `${v.size}: ${v.stock}`).join("; "), sizes.reduce((n, v) => n + v.stock, 0),
        p.fabric, p.care, p.fit_notes, p.description]);
    }
    if (data.length < 1000) break;
  }
  return new Response("\ufeff" + csv(rows), { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="look-in-products-${new Date().toISOString().slice(0, 10)}.csv"`,
    "cache-control": "private, no-store",
  } });
}
