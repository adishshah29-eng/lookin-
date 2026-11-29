"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DEFAULT_SIZES, type SizeChart } from "@/lib/product";
import { ActionForm, type ActionState } from "../../action-form";

export type EditableProduct = {
  name: string; slug: string; description: string; fabric: string; care: string; fit_notes: string;
  category_id: string | null; colour_name: string; colour_hex: string | null;
  price: number; compare_at_price: number | null; size_chart: SizeChart | null;
  cod_available: boolean; is_active: boolean;
  product_variants: { id: string; size: string; stock: number }[];
};

type Props = {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  product?: EditableProduct;
  categories: { id: string; name: string }[];
  defaultChart: SizeChart;
  /** the photos card, once the product exists */
  media?: React.ReactNode;
};

type Size = { key: string; id?: string; size: string; stock: string; was?: number };

// blank stays blank; anything that isn't a number is sent as typed, so the server can refuse it
const measure = (typed = "") => (typed.trim() === "" ? null : Number.isFinite(Number(typed)) ? Number(typed) : typed);

/** Next keeps a page's state while another is shown: "Add product" must start blank every time. */
export function NewProductForm(props: Omit<Props, "product" | "media">) {
  return <ProductForm key={useRouter().bfcacheId} {...props} />;
}

export function ProductForm({ action, product, categories, defaultChart, media }: Props) {
  const next = useRef(0);
  const newKey = () => `added-${next.current++}`;

  const [sizes, setSizes] = useState<Size[]>(() =>
    product
      ? product.product_variants.map((v) => ({ key: v.id, id: v.id, size: v.size, stock: String(v.stock), was: v.stock }))
      : DEFAULT_SIZES.map((size) => ({ key: size, size, stock: "0" })),
  );
  const setSize = (key: string, change: Partial<Size>) =>
    setSizes((list) => list.map((s) => (s.key === key ? { ...s, ...change } : s)));

  // the chart has one row per size; cells are kept by row and column key, so renaming either keeps the numbers
  const start = product?.size_chart ?? defaultChart;
  const [ownChart, setOwnChart] = useState(Boolean(product?.size_chart));
  const [unit, setUnit] = useState(start.unit);
  const [columns, setColumns] = useState(() => start.columns.map((name, i) => ({ key: `c${i}`, name })));
  const [cells, setCells] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      sizes.flatMap((s) => {
        const row = start.rows.find((r) => r.size === s.size);
        return start.columns.map((_, i) => [`${s.key}:c${i}`, String(row?.values[i] ?? "")]);
      }),
    ),
  );

  const variants = sizes.map(({ id, size, stock, was }) => ({ id, size, stock: Number(stock), was }));
  const chart = {
    unit,
    columns: columns.map((c) => c.name),
    rows: sizes.map((s) => ({ size: s.size, values: columns.map((c) => measure(cells[`${s.key}:${c.key}`])) })),
  };

  return (
    <ActionForm action={action} className="grid gap-4">
      <input type="hidden" name="variants" value={JSON.stringify(variants)} />
      <input type="hidden" name="size_chart" value={ownChart ? JSON.stringify(chart) : ""} />

      {/* as in Shopify: what the product is on the left, how it is filed on the right */}
      <div className="layout">
      <div>
      <section className="card grid gap-4">
        <label className="field">Title<input name="name" defaultValue={product?.name} required maxLength={120} /></label>
        <label className="field">Description<textarea name="description" rows={5} defaultValue={product?.description} maxLength={4000} /></label>
      </section>

      {media ?? (
        <section className="card grid gap-2">
          <h2>Media</h2>
          <p className="hint">Save the product first, then add photos here.</p>
        </section>
      )}

      <section className="card grid gap-4">
        <h2>Details</h2>
        <label className="field">Fabric<input name="fabric" defaultValue={product?.fabric} maxLength={200} /></label>
        <label className="field">Care instructions<textarea name="care" rows={2} defaultValue={product?.care} maxLength={1000} /></label>
        <label className="field">Fit notes<textarea name="fit_notes" rows={2} defaultValue={product?.fit_notes} maxLength={1000} /></label>
      </section>

      <section className="card grid gap-4">
        <h2>Pricing</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="field">Price (₹)<input name="price" inputMode="decimal" required defaultValue={product ? product.price / 100 : ""} /></label>
          <label className="field">Original price (₹)<input name="compare_at_price" inputMode="decimal" defaultValue={product?.compare_at_price ? product.compare_at_price / 100 : ""} /></label>
        </div>
        <p className="hint">The original price is optional. It shows struck through.</p>
        <label className="check"><input type="checkbox" name="cod_available" defaultChecked={product?.cod_available ?? false} />Cash on delivery available</label>
      </section>

      <section className="card grid gap-3">
        <h2>Sizes and stock</h2>
        <p className="hint">Each size is a variant with its own stock.</p>
        {sizes.map((s, i) => (
          <div key={s.key} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <label className="field">Size<input value={s.size} maxLength={20} onChange={(e) => setSize(s.key, { size: e.target.value })} /></label>
            <label className="field">Stock<input value={s.stock} inputMode="numeric" onFocus={(e) => e.target.select()} onChange={(e) => setSize(s.key, { stock: e.target.value })} /></label>
            <button type="button" className="ghost" aria-label={`Remove size ${s.size || i + 1}`}
              onClick={() => setSizes((list) => list.filter((x) => x.key !== s.key))}>✕</button>
          </div>
        ))}
        <button type="button" className="ghost justify-self-start"
          onClick={() => setSizes((list) => [...list, { key: newKey(), size: "", stock: "0" }])}>Add size</button>
      </section>

      <section className="card grid gap-3">
        <h2>Size chart</h2>
        <label className="check"><input type="checkbox" checked={!ownChart} onChange={(e) => setOwnChart(!e.target.checked)} />Use the shop’s standard chart</label>
        {ownChart && (
          <>
            <label className="field w-40">
              Measured in
              <select value={unit} onChange={(e) => setUnit(e.target.value as SizeChart["unit"])}>
                <option value="in">Inches</option>
                <option value="cm">Centimetres</option>
              </select>
            </label>
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1">
                <thead>
                  <tr>
                    <th scope="col" className="hint text-left">Size</th>
                    {columns.map((c, i) => (
                      <th scope="col" key={c.key} className="min-w-24">
                        <input value={c.name} maxLength={20} aria-label={`Name of measurement ${i + 1}`}
                          onChange={(e) => setColumns((list) => list.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} />
                        <button type="button" className="hint min-h-11 w-full cursor-pointer underline"
                          onClick={() => setColumns((list) => list.filter((x) => x.key !== c.key))}>Remove<span className="sr-only"> {c.name}</span></button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((s) => (
                    <tr key={s.key}>
                      <th scope="row" className="pr-2 text-left whitespace-nowrap">{s.size || "–"}</th>
                      {columns.map((c) => (
                        <td key={c.key}>
                          <input inputMode="decimal" aria-label={`${c.name} for size ${s.size}`} value={cells[`${s.key}:${c.key}`] ?? ""}
                            onChange={(e) => setCells((all) => ({ ...all, [`${s.key}:${c.key}`]: e.target.value }))} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="ghost justify-self-start"
              onClick={() => setColumns((list) => [...list, { key: newKey(), name: "" }])}>Add measurement</button>
          </>
        )}
      </section>

      </div>

      <div>
      <section className="card grid gap-2">
        <h2>Status</h2>
        <select name="is_active" defaultValue={product?.is_active === false ? "" : "on"} aria-label="Status">
          <option value="on">Active</option>
          <option value="">Draft</option>
        </select>
        <p className="hint">Draft hides it from the shop. It stays in past orders.</p>
      </section>

      <section className="card grid gap-4">
        <h2>Product organisation</h2>
        <label className="field">
          Category
          <select name="category_id" defaultValue={product?.category_id ?? ""}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">Colour name<input name="colour_name" defaultValue={product?.colour_name} maxLength={60} /></label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="check"><input type="checkbox" name="swatch" defaultChecked={product ? Boolean(product.colour_hex) : true} />Show a colour dot</label>
          <input type="color" name="colour_hex" defaultValue={product?.colour_hex ?? "#8a1230"} aria-label="Colour of the dot" />
        </div>
      </section>

      <section className="card grid gap-2">
        <h2>Web address</h2>
        <input name="slug" defaultValue={product?.slug} maxLength={80} autoCapitalize="none" aria-label="Web address" />
        <p className="hint">Leave empty to make it from the title.</p>
      </section>
      </div>
      </div>

      <div className="flex justify-end border-t border-[#e1e1e1] pt-4">
        <button className="button">{product ? "Save" : "Save, then add photos"}</button>
      </div>
    </ActionForm>
  );
}
