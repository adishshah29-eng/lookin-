import { requireAdmin } from "@/lib/admin";
import { csv } from "@/lib/csv";

/** Every customer as a spreadsheet file, biggest spenders first. */
export async function GET() {
  const db = await requireAdmin();
  const rows: (string | number)[][] = [["Phone", "Name", "Email", "City", "Orders", "Spent (₹)", "First order", "Last order", "Tags", "Notes"]];
  // Supabase returns at most 1000 rows a request, so read in pages
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("customer_summary").select("phone, name, email, city, orders, spent, first_order, last_order, tags, notes")
      .order("spent", { ascending: false }).order("phone").range(from, from + 999);
    if (error) return new Response(`Could not load the customers: ${error.message}`, { status: 500 });
    for (const c of data) rows.push([c.phone, c.name, c.email ?? "", c.city, c.orders, c.spent / 100, c.first_order, c.last_order, c.tags.join("; "), c.notes]);
    if (data.length < 1000) break;
  }
  return new Response("\ufeff" + csv(rows), { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="look-in-customers-${new Date().toISOString().slice(0, 10)}.csv"`,
    "cache-control": "private, no-store",
  } });
}
