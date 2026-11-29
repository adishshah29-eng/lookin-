import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { imageUrl, rupees } from "@/lib/shop";
import { ActionForm } from "../../action-form";
import { setActive } from "./actions";

export default async function Products() {
  const db = await requireAdmin();
  const { data: products, error } = await db
    .from("products")
    .select("id, name, colour_name, price, is_active, product_images(storage_path, position), product_variants(stock)")
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "product_images" });
  if (error) throw new Error(`Could not load products: ${error.message}`);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1>Products</h1>
        <Link href="/admin/products/new" className="button">Add product</Link>
      </div>
      {products.length === 0 && <p className="card mt-4">No products yet. Tap “Add product” to add your first kurti.</p>}
      <ul className="mt-4 grid gap-2">
        {products.map((p) => {
          const stock = p.product_variants.reduce((sum, v) => sum + v.stock, 0);
          const photo = p.product_images[0]?.storage_path;
          return (
            <li key={p.id} className="card flex items-center gap-3 !p-3">
              <Link href={`/admin/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="thumb">
                  {photo ? <Image src={imageUrl(photo)} alt="" fill sizes="64px" /> : "No photo"}
                </span>
                <span className="min-w-0">
                  <b className="block truncate">{p.name}</b>
                  <span className="hint block">{[rupees(p.price), p.colour_name].filter(Boolean).join(" · ")}</span>
                  <span className={stock ? "hint block" : "error block text-[13px]"}>{stock ? `${stock} in stock` : "Sold out"}</span>
                </span>
              </Link>
              <ActionForm action={setActive.bind(null, p.id, !p.is_active)}>
                <button role="switch" aria-checked={p.is_active} aria-label={`Show ${p.name} in the shop`}
                  className="grid min-h-11 min-w-14 cursor-pointer justify-items-center gap-1 content-center">
                  <span className="switch" aria-hidden="true" />
                  <span className="hint text-[11px]" aria-hidden="true">{p.is_active ? "Shown" : "Hidden"}</span>
                </button>
              </ActionForm>
            </li>
          );
        })}
      </ul>
    </>
  );
}
