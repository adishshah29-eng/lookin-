import Image from "next/image";
import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { imageUrl, rupees } from "@/lib/shop";
import { ActionForm } from "../../action-form";
import { PageHead } from "../page-head";
import { setActive } from "./actions";

export default async function Products() {
  const db = await pageDb();
  const { data: products, error } = await db
    .from("products")
    .select("id, name, colour_name, price, is_active, product_images(storage_path, position), product_variants(stock)")
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "product_images" });
  if (error) throw new Error(`Could not load products: ${error.message}`);

  return (
    <>
      <PageHead title="Products" actions={<><Link href="/admin/inventory" className="ghost">Inventory</Link><Link href="/admin/products/new" className="button">Add product</Link></>} />
      <div className="card flush">
        {products.length === 0 ? (
          <p className="hint p-4">No products yet. Tap “Add product” to add your first kurti.</p>
        ) : (
          <>
            <div className="index-head products-grid" aria-hidden="true">
              <span /><span>Product</span><span>Status</span><span>Inventory</span><span className="money">Price</span><span>Shown</span>
            </div>
            <ul className="index">
              {products.map((p) => {
                const stock = p.product_variants.reduce((sum, v) => sum + v.stock, 0);
                const sizes = p.product_variants.length;
                const photo = p.product_images[0]?.storage_path;
                return (
                  <li key={p.id}>
                    <div className="index-row products-grid">
                      <span className="thumb pic">{photo ? <Image src={imageUrl(photo)} alt="" fill sizes="40px" /> : "No photo"}</span>
                      <Link href={`/admin/products/${p.id}`} className="cover name num truncate">{p.name}</Link>
                      <span className="meta">
                        <span><span className={`badge ${p.is_active ? "success" : ""}`}>{p.is_active ? "Active" : "Draft"}</span></span>
                        <span className={stock ? "hint" : "error"}>{stock ? `${stock} in stock for ${sizes} ${sizes === 1 ? "size" : "sizes"}` : "Sold out"}</span>
                        <span className="money hint">{rupees(p.price)}</span>
                      </span>
                      <ActionForm action={setActive.bind(null, p.id, !p.is_active)} className="above switch-cell">
                        <button role="switch" aria-checked={p.is_active} aria-label={`Show ${p.name} in the shop`}
                          className="grid min-h-[var(--h)] min-w-11 cursor-pointer place-items-center">
                          <span className="switch" aria-hidden="true" />
                        </button>
                      </ActionForm>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
