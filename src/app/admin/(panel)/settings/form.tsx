"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { SizeChart } from "@/lib/product";
import { ActionForm } from "../../action-form";
import { saveSettings } from "./actions";

export type SettingsValues = {
  shop_name: string; whatsapp_number: string; contact_phone: string; contact_email: string; shop_address: string;
  instagram_url: string; announcement_text: string; service_strip: string[]; shipping_fee: number;
  free_shipping_threshold: number | null; state_fees: Record<string, number>; gst_rate: number; exchange_policy: string; size_chart: SizeChart;
  order_alerts_enabled: boolean; alert_email: string;
};

// blank stays blank; anything that isn't a number is sent as typed, so the server can refuse it
const measure = (typed: string) => (typed.trim() === "" ? null : Number.isFinite(Number(typed)) ? Number(typed) : typed);

/** The shop's standard size chart: rows of sizes, columns of measurements. */
function ChartEditor({ start }: { start: SizeChart }) {
  const next = useRef(0);
  const newKey = () => `added-${next.current++}`;
  const [unit, setUnit] = useState(start.unit);
  const [columns, setColumns] = useState(() => start.columns.map((name, i) => ({ key: `c${i}`, name })));
  const [rows, setRows] = useState(() =>
    start.rows.map((r, i) => ({ key: `r${i}`, size: r.size, values: Object.fromEntries(r.values.map((v, c) => [`c${c}`, String(v ?? "")])) as Record<string, string> })),
  );
  const row = (key: string, change: (r: (typeof rows)[number]) => (typeof rows)[number]) =>
    setRows((list) => list.map((r) => (r.key === key ? change(r) : r)));
  const chart = { unit, columns: columns.map((c) => c.name), rows: rows.map((r) => ({ size: r.size, values: columns.map((c) => measure(r.values[c.key] ?? "")) })) };

  return (
    <>
      <input type="hidden" name="size_chart" value={JSON.stringify(chart)} />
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
              <th scope="col" className="hint min-w-20 text-left">Size</th>
              {columns.map((c, i) => (
                <th scope="col" key={c.key} className="min-w-24">
                  <input value={c.name} maxLength={20} aria-label={`Name of measurement ${i + 1}`}
                    onChange={(e) => setColumns((list) => list.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} />
                  <button type="button" className="hint min-h-11 w-full cursor-pointer underline"
                    onClick={() => setColumns((list) => list.filter((x) => x.key !== c.key))}>Remove<span className="sr-only"> {c.name}</span></button>
                </th>
              ))}
              <th><span className="sr-only">Remove size</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key}>
                <td><input value={r.size} maxLength={20} aria-label={`Size ${i + 1}`} onChange={(e) => row(r.key, (x) => ({ ...x, size: e.target.value }))} /></td>
                {columns.map((c) => (
                  <td key={c.key}>
                    <input inputMode="decimal" aria-label={`${c.name} for size ${r.size}`} value={r.values[c.key] ?? ""}
                      onChange={(e) => row(r.key, (x) => ({ ...x, values: { ...x.values, [c.key]: e.target.value } }))} />
                  </td>
                ))}
                <td><button type="button" className="ghost !px-0" aria-label={`Remove size ${r.size || i + 1}`} onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="ghost" onClick={() => setRows((list) => [...list, { key: newKey(), size: "", values: {} }])}>Add size</button>
        <button type="button" className="ghost" onClick={() => setColumns((list) => [...list, { key: newKey(), name: "" }])}>Add measurement</button>
      </div>
    </>
  );
}

export function SettingsForm({ values: v }: { values: SettingsValues }) {
  const field = (name: keyof SettingsValues, label: string, max: number, type = "text") => (
    <label className="field">{label}<input name={name} type={type} defaultValue={String(v[name] ?? "")} maxLength={max} /></label>
  );
  return (
    <ActionForm action={saveSettings} className="grid gap-4">
      <section className="annotated">
        <div><h2>Shop details</h2><p className="hint">How customers reach you. The WhatsApp number turns on the WhatsApp buttons.</p></div>
        <div className="card grid gap-3">
        {field("shop_name", "Shop name", 60)}
        {field("whatsapp_number", "WhatsApp number", 16, "tel")}
        {field("contact_phone", "Contact phone", 16, "tel")}
        {field("contact_email", "Contact email", 120, "email")}
        <label className="field">Shop address<textarea name="shop_address" rows={2} defaultValue={v.shop_address} maxLength={300} /></label>
        {field("instagram_url", "Instagram link", 200, "url")}
        </div>
      </section>

      <section className="annotated">
        <div><h2>Shipping</h2><p className="hint">What checkout charges. Cash on delivery is switched on or off on <Link href="/admin" className="underline">Home</Link>.</p></div>
        <div className="card grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="field">Shipping fee (₹)<input name="shipping_fee" inputMode="decimal" required defaultValue={v.shipping_fee / 100} /></label>
          <label className="field">Free shipping from (₹)<input name="free_shipping_threshold" inputMode="decimal" defaultValue={v.free_shipping_threshold ? v.free_shipping_threshold / 100 : ""} /></label>
        </div>
        <p className="hint">Leave “free shipping from” empty if shipping is never free.</p>
        <label className="field">Different fee for some states (one per line, like Kerala = 120)
          <textarea name="state_fees" rows={3} defaultValue={Object.entries(v.state_fees).map(([s, p]) => `${s} = ${p / 100}`).join("\n")} maxLength={2000} placeholder="Kerala = 120" />
        </label>
        <p className="hint">Other states pay the shipping fee above. Free shipping still applies everywhere.</p>
        <label className="field">GST rate on invoices (%)<input name="gst_rate" inputMode="numeric" required defaultValue={v.gst_rate} maxLength={2} /></label>
        <p className="hint">Prices already include GST. This only shows “includes GST” on invoices; 0 hides the line.</p>
        </div>
      </section>

      <section className="annotated">
        <div><h2>Words on the site</h2><p className="hint">The announcement bar, the service lines and the exchange policy.</p></div>
        <div className="card grid gap-3">
        {field("announcement_text", "Announcement bar", 120)}
        <p className="hint">Leave empty to hide it. It also stays hidden while it only repeats “exchange” or “cash on delivery”.</p>
        {[0, 1, 2, 3].map((i) => (
          <label key={i} className="field">Service line {i + 1}<input name={`service_${i + 1}`} defaultValue={v.service_strip[i] ?? ""} maxLength={60} /></label>
        ))}
        <label className="field">Exchange and return policy<textarea name="exchange_policy" rows={4} defaultValue={v.exchange_policy} maxLength={1500} /></label>
        <p className="hint">Text starting with “[Placeholder]” isn’t shown to customers.</p>
        </div>
      </section>

      <section className="annotated">
        <div><h2>Standard size chart</h2><p className="hint">Used by every product that has no chart of its own.</p></div>
        <div className="card grid gap-3">
        <ChartEditor start={v.size_chart} />
        </div>
      </section>

      <section className="annotated">
        <div><h2>Order alerts</h2><p className="hint">An email to you for each new order.</p></div>
        <div className="card grid gap-3">
        <label className="check"><input type="checkbox" name="order_alerts_enabled" defaultChecked={v.order_alerts_enabled} />Email me about each new order</label>
        {field("alert_email", "Send alerts to", 120, "email")}
        <p className="hint">Emails are sent only once the email service key is set up.</p>
        </div>
      </section>

      <div className="flex justify-end border-t border-[#e1e1e1] pt-4"><button className="button">Save settings</button></div>
    </ActionForm>
  );
}
