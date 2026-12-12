import { pageDb } from "@/lib/admin";
import { STATES } from "@/lib/cart";
import { MANUAL_LINES } from "@/lib/manual";
import { ActionForm } from "../../../action-form";
import { PageHead } from "../../page-head";
import { createManualOrder } from "../actions";

/** An order for a sale made outside the website, such as on WhatsApp. */
export default async function NewOrder() {
  const db = await pageDb();
  const [products, settings] = await Promise.all([
    db.from("products").select("name, colour_name, price, product_variants(id, size, stock, position)").order("name").order("position", { referencedTable: "product_variants" }),
    db.from("settings").select("shipping_fee").single(),
  ]);
  if (products.error || settings.error) throw new Error(`Could not load the form: ${(products.error ?? settings.error)!.message}`);
  const fee = (settings.data.shipping_fee / 100).toString();

  return (
    <>
      <PageHead title="New order" back={["/admin/orders", "Orders"]} sub="For a sale made outside the website. Stock is taken straight away." />
      <ActionForm action={createManualOrder} className="layout">
        <div className="grid min-w-0 content-start gap-4">
          <section className="card grid gap-3">
            <h2>Kurtis</h2>
            {Array.from({ length: MANUAL_LINES }, (_, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_64px_96px] gap-2">
                <select name={`variant_${i}`} aria-label={`Kurti ${i + 1}`} defaultValue="">
                  <option value="">{i === 0 ? "Choose a kurti and size" : "— none —"}</option>
                  {products.data.map((p) => (
                    <optgroup key={p.name + p.colour_name} label={`${p.name}${p.colour_name ? ` · ${p.colour_name}` : ""} · ₹${p.price / 100}`}>
                      {p.product_variants.map((v) => <option key={v.id} value={v.id} disabled={v.stock < 1}>{v.size} ({v.stock ? `${v.stock} left` : "sold out"})</option>)}
                    </optgroup>
                  ))}
                </select>
                <input name={`qty_${i}`} type="number" min={1} max={20} defaultValue={i === 0 ? 1 : undefined} aria-label={`Quantity ${i + 1}`} placeholder="Qty" />
                <input name={`price_${i}`} inputMode="decimal" aria-label={`Price each ${i + 1}, if not the usual`} placeholder="Price ₹" />
              </div>
            ))}
            <p className="hint">Leave the price empty to use the kurti’s usual price. Type one to give a discount.</p>
          </section>

          <section className="card grid gap-3">
            <h2>Payment</h2>
            <label className="field">How it is paid
              <select name="payment" defaultValue="cod">
                <option value="cod">Cash on delivery: collect when it arrives</option>
                <option value="paid">Already paid (UPI, bank transfer or cash)</option>
              </select>
            </label>
            <label className="field">Shipping (₹)<input name="shipping" inputMode="decimal" defaultValue={fee} /></label>
          </section>
        </div>

        <div className="grid min-w-0 content-start gap-4">
          <section className="card grid gap-3">
            <h2>Customer</h2>
            <label className="field">Name<input name="name" autoComplete="off" required maxLength={80} /></label>
            <label className="field">Mobile number<input name="phone" inputMode="tel" autoComplete="off" required /></label>
            <label className="field">Email (optional)<input name="email" type="email" autoComplete="off" maxLength={120} /></label>
            <label className="field">Address<input name="address1" autoComplete="off" required maxLength={160} /></label>
            <label className="field">Address, second line<input name="address2" autoComplete="off" maxLength={160} /></label>
            <label className="field">City<input name="city" autoComplete="off" required maxLength={60} /></label>
            <label className="field">State
              <select name="state" required defaultValue="">
                <option value="" disabled>Choose a state</option>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="field">Pincode<input name="pincode" inputMode="numeric" autoComplete="off" required maxLength={6} /></label>
            <label className="field">Note<input name="notes" maxLength={300} /></label>
          </section>
          <button className="button justify-self-end">Place order</button>
        </div>
      </ActionForm>
    </>
  );
}
