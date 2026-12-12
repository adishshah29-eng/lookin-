import Link from "next/link";
import { pageDb } from "@/lib/admin";
import { ActionForm } from "../../action-form";
import { AdminIcon } from "../icons";
import { PageHead } from "../page-head";
import { nudge, setStock } from "./actions";

const LOW = 2; // as on the dashboard
const SHOW = [["all", "All"], ["low", "Low"], ["out", "Sold out"]] as const;
const REASONS = ["Recount", "Received stock", "Damaged or lost", "Sold elsewhere", "Other"];

export default async function Inventory({ searchParams }: PageProps<"/admin/inventory">) {
  const q = await searchParams;
  const db = await pageDb();
  const show = SHOW.find(([k]) => k === q.show)?.[0] ?? "all";
  const typed = typeof q.q === "string" ? q.q.trim().slice(0, 60).replace(/[%_,()]/g, "") : "";
  let request = db.from("products").select("id, name, colour_name, is_active, product_variants(id, size, stock, position)")
    .order("name").order("position", { referencedTable: "product_variants" });
  if (typed) request = request.ilike("name", `%${typed}%`);
  const { data, error } = await request;
  if (error) throw new Error(`Could not load the inventory: ${error.message}`);

  const all = (data ?? []).flatMap((p) => p.product_variants);
  const totals = { pieces: all.reduce((n, v) => n + v.stock, 0), low: all.filter((v) => v.stock > 0 && v.stock <= LOW).length, out: all.filter((v) => v.stock === 0).length };
  const keep = (stock: number) => show === "all" || (show === "low" ? stock > 0 && stock <= LOW : stock === 0);
  const products = (data ?? []).map((p) => ({ ...p, sizes: p.product_variants.filter((v) => keep(v.stock)) })).filter((p) => p.sizes.length);

  return (
    <>
      <PageHead title="Inventory" actions={<Link href="/admin/inventory/history" className="ghost">History</Link>} />
      <div className="card flush">
        <dl className="metrics p-4">
          {[["Pieces in stock", totals.pieces], ["Low (≤ " + LOW + " left)", totals.low], ["Sold out sizes", totals.out]].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end"><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <div className="card-bar border-t border-[#e3e3e3]">
          <div className="filters flex-1">
            {SHOW.map(([k, label]) => <Link key={k} href={`/admin/inventory?show=${k}${typed ? `&q=${encodeURIComponent(typed)}` : ""}`} aria-current={k === show ? "page" : undefined}>{label}</Link>)}
          </div>
          <form action="/admin/inventory" className="flex gap-2" role="search">
            <input type="hidden" name="show" value={show} />
            <input key={typed} name="q" defaultValue={typed} placeholder="Product name" aria-label="Product name" maxLength={60} className="!w-56" />
            <button className="ghost" aria-label="Search"><AdminIcon name="search" /></button>
          </form>
        </div>
        {products.length === 0 ? (
          <p className="hint p-4">{typed || show !== "all" ? "Nothing matches." : "No products yet."}</p>
        ) : (
          <ul className="index">
            {products.map((p) => (
              <li key={p.id} className="inv-product">
                <h2 className="inv-name"><Link href={`/admin/products/${p.id}`} className="plain">{p.name}</Link>
                  {p.colour_name && <span className="hint"> · {p.colour_name}</span>}{!p.is_active && <span className="badge ml-2">Draft</span>}</h2>
                {p.sizes.map((v) => (
                  <div key={v.id} className="inv-row">
                    <b className="inv-size">{v.size}</b>
                    <span className={`inv-stock badge ${v.stock === 0 ? "critical" : v.stock <= LOW ? "warning" : ""}`}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</span>
                    <span className="inv-nudge">
                      <ActionForm action={nudge.bind(null, v.id, -1)}><button className="ghost" aria-label={`One less of ${p.name} size ${v.size}`} disabled={v.stock === 0}>−</button></ActionForm>
                      <ActionForm action={nudge.bind(null, v.id, 1)}><button className="ghost" aria-label={`One more of ${p.name} size ${v.size}`}>+</button></ActionForm>
                    </span>
                    <ActionForm key={v.stock} action={setStock.bind(null, v.id)} className="inv-set">
                      <input name="stock" inputMode="numeric" defaultValue={v.stock} aria-label={`Set the stock of ${p.name} size ${v.size}`} className="!w-16" />
                      <select name="reason" aria-label="Reason" defaultValue="Recount">{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
                      <button className="ghost">Set</button>
                    </ActionForm>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
