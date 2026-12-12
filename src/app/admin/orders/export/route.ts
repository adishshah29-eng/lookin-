import { requireAdmin } from "@/lib/admin";
import { csv } from "@/lib/csv";
import { FILTERS, STATUS_LABEL, type Status } from "@/lib/orders";

/** Orders as a spreadsheet file: the tab chosen on the Orders page (or all), newest first. */
export async function GET(request: Request) {
  const db = await requireAdmin();
  const show = new URL(request.url).searchParams.get("show");
  const statuses = FILTERS.find(([k]) => k === show)?.[2] ?? null;
  const rows: (string | number)[][] = [["Order", "Date", "Customer", "Phone", "Email", "Address", "City", "State", "Pincode", "Items", "Pieces",
    "Subtotal (₹)", "Shipping (₹)", "Total (₹)", "Payment", "Payment status", "Status", "Courier", "Tracking number", "Tags"]];
  // Supabase returns at most 1000 rows a request, so read in pages
  for (let from = 0; ; from += 1000) {
    let query = db.from("orders")
      .select("order_number, created_at, customer_name, phone, email, address_line1, address_line2, city, state, pincode, payment_method, payment_status, status, subtotal, shipping_fee, total, courier_name, tracking_number, tags, order_items(product_name, size, qty)")
      .order("created_at", { ascending: false }).range(from, from + 999);
    if (statuses) query = query.in("status", statuses);
    const { data, error } = await query;
    if (error) return new Response(`Could not load the orders: ${error.message}`, { status: 500 });
    for (const o of data) {
      rows.push([o.order_number, o.created_at, o.customer_name, o.phone, o.email ?? "", [o.address_line1, o.address_line2].filter(Boolean).join(", "), o.city, o.state, o.pincode,
        o.order_items.map((i) => `${i.product_name} (${i.size}) x${i.qty}`).join("; "), o.order_items.reduce((n, i) => n + i.qty, 0),
        o.subtotal / 100, o.shipping_fee / 100, o.total / 100, o.payment_method === "cod" ? "Cash on delivery" : "Online", o.payment_status,
        STATUS_LABEL[o.status as Status], o.courier_name, o.tracking_number, o.tags.join("; ")]);
    }
    if (data.length < 1000) break;
  }
  return new Response("\ufeff" + csv(rows), { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="look-in-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    "cache-control": "private, no-store",
  } });
}
