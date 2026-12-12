// Dashboard charts, drawn as plain SVG / HTML so the admin loads no chart library. They grow in with CSS only.
import { rupees } from "@/lib/cart";

// amounts are in paise, as everywhere else
const short = (paise: number, n = Math.round(paise / 100)) => (n >= 100_000 ? `₹${+(n / 100_000).toFixed(1)}L` : n >= 1000 ? `₹${+(n / 1000).toFixed(1)}k` : `₹${n}`);
const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** Sales per day as bars, with the busiest day setting the height. */
export function SalesChart({ series }: { series: { day: string; sales: number; orders: number }[] }) {
  const W = 640, H = 200, top = 12, bottom = 26, left = 54;
  const max = Math.max(...series.map((d) => d.sales), 1);
  const slot = (W - left) / series.length;
  const bar = Math.max(slot * 0.62, 1.5);
  const ticks = [0, 0.5, 1];
  const labelAt = new Set([0, Math.floor((series.length - 1) / 2), series.length - 1]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Sales per day, highest ${rupees(max)}`} className="chart">
      {ticks.map((t) => {
        const y = top + (H - top - bottom) * (1 - t);
        return <g key={t}><line x1={left} x2={W} y1={y} y2={y} className="grid-line" /><text x={left - 6} y={y + 4} textAnchor="end">{short(Math.round(max * t))}</text></g>;
      })}
      {series.map((d, i) => {
        const h = ((H - top - bottom) * d.sales) / max;
        const x = left + i * slot + (slot - bar) / 2;
        return (
          <g key={d.day}>
            <rect x={x} y={H - bottom - Math.max(h, d.sales ? 2 : 0)} width={bar} height={Math.max(h, d.sales ? 2 : 0)} rx={Math.min(3, bar / 2)} className="bar" style={{ "--i": i } as React.CSSProperties}>
              <title>{`${dayLabel(d.day)}: ${rupees(d.sales)}, ${d.orders} ${d.orders === 1 ? "order" : "orders"}`}</title>
            </rect>
            {labelAt.has(i) && <text x={x + bar / 2} y={H - 6} textAnchor={i === 0 ? "start" : i === series.length - 1 ? "end" : "middle"}>{dayLabel(d.day)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** A ranked list with a bar behind each row, sized against the biggest. */
export function BarList({ rows, empty }: { rows: { name: string; value: number; note?: string }[]; empty: string }) {
  if (!rows.length) return <p className="hint">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="barlist">
      {rows.map((r, i) => (
        <li key={r.name} style={{ "--i": i } as React.CSSProperties}>
          <span className="truncate">{r.name}</span>
          <span className="hint">{r.note}</span>
          <span className="track"><i style={{ "--w": `${(r.value / max) * 100}%` } as React.CSSProperties} /></span>
        </li>
      ))}
    </ul>
  );
}
