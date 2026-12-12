import Image from "next/image";
import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { imageUrl, rupees } from "@/lib/shop";
import { ActionForm } from "../../action-form";
import { AdminIcon } from "../icons";
import { PageHead } from "../page-head";
import { bulkHide, bulkShow, setActive } from "./actions";

const SHOW = [["all", "All"], ["active", "Active"], ["draft", "Draft"], ["out", "Sold out"]] as const;

export default async function Products({ searchParams }: PageProps<"/admin/products">) {
  const q = await searchParams;
  const db = await pageDb();
  const show = SHOW.find(([k]) => k === q.show)?.[0] ?? "all";
  const typed = typeof q.q === "string" ? q.q.trim().slice(0, 60).replace(/[%_,()]/g, "") : "";
  let request = db
    .from("products")
    .select("id, name, colour_name, price, is_active, product_images(storage_path, position), product_variants(stock)")
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "product_images" });
  if (typed) request = request.ilike("name", `%${typed}%`);
  if (show === "active" || show === "draft") request = request.eq("is_active", show === "active");
  const { data, error } = await request;
  if (error) throw new Error(`Could not load products: ${error.message}`);
  const products = show === "out" ? data.filter((p) => p.product_variants.every((v) => v.stock === 0)) : data;

  return (
    <>
      <PageHead title="Products" actions={<><a href="/admin/products/export" className="ghost" download>Export CSV</a><Link href="/admin/inventory" className="ghost">Inventory</Link><Link href="/admin/products/new" className="button">Add product</Link></>} />
      <div className="card flush">
        <div className="card-bar">
          <div className="filters flex-1">
            {SHOW.map(([k, label]) => <Link key={k} href={`/admin/products?show=${k}${typed ? `&q=${encodeURIComponent(typed)}` : ""}`} aria-current={k === show ? "page" : undefined}>{label}</Link>)}
          </div>
          <form action="/admin/products" className="flex gap-2" role="search">
            <input type="hidden" name="show" value={show} />
            <input key={typed} name="q" defaultValue={typed} placeholder="Product name" aria-label="Product name" maxLength={60} className="!w-56" />
            <button className="ghost" aria-label="Search"><AdminIcon name="search" /></button>
          </form>
        </div>
        {products.length === 0 ? (
          <p className="hint p-4">{typed || show !== "all" ? "Nothing matches." : "No products yet. Tap “Add product” to add your first kurti."}</p>
        ) : (
          <>
            <div className="index-head products-grid sel" aria-hidden="true">
              <span /><span>Product</span><span>Status</span><span>Inventory</span><span className="money">Price</span><span>Shown</span>
            </div>
            <ul className="index">
              {products.map((p) => {
                const stock = p.product_variants.reduce((sum, v) => sum + v.stock, 0);
                const sizes = p.product_variants.length;
                const photo = p.product_images[0]?.storage_path;
                return (
                  <li key={p.id} className="relative">
                    <input type="checkbox" name="ids" value={p.id} form="bulk" className="pick" aria-label={`Select ${p.name}`} />
                    <div className="index-row products-grid sel">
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
            <form id="bulk" className="bulk card-bar">
              <span className="hint">With the selected products:</span>
              <button formAction={bulkShow} className="ghost">Show in shop</button>
              <button formAction={bulkHide} className="ghost">Hide from shop</button>
            </form>
          </>
        )}
      </div>
    </>
  );
}
