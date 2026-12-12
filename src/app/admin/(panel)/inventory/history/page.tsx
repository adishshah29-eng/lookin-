import { pageDb } from "@/lib/admin";
import { when } from "@/lib/orders";
import { PageHead } from "../../page-head";

const LIMIT = 200;

/** Every change to stock, newest first. */
export default async function StockHistory() {
  const db = await pageDb();
  const { data, error } = await db.from("stock_events").select("id, product_name, size, change, stock_after, reason, created_at")
    .order("created_at", { ascending: false }).limit(LIMIT);
  if (error) throw new Error(`Could not load the history: ${error.message}`);

  return (
    <>
      <PageHead title="Stock history" back={["/admin/inventory", "Inventory"]} sub="Every change to stock, whether from an order, a return, a product edit or you." />
      <div className="card flush">
        {data.length === 0 ? (
          <p className="hint p-4">Nothing yet. Changes show here from now on.</p>
        ) : (
          <>
            <div className="index-head history-grid" aria-hidden="true">
              <span>Kurti</span><span className="money">Change</span><span className="money">Left</span><span>Reason</span><span>When</span>
            </div>
            <ul className="index">
              {data.map((e) => (
                <li key={e.id} className="index-row history-grid">
                  <span className="truncate"><b className="font-[550]">{e.product_name}</b> <span className="hint">· {e.size}</span></span>
                  <span className={`money ${e.change < 0 ? "" : "text-[#0c5132]"}`}>{e.change > 0 ? `+${e.change}` : e.change}</span>
                  <span className="money">{e.stock_after}</span>
                  <span className="reason hint">{e.reason ?? (e.change < 0 ? "Sold or taken" : "Returned, cancelled or edited")}</span>
                  <span className="date hint">{when(e.created_at)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {data.length === LIMIT && <p className="hint mt-3">Showing the latest {LIMIT} changes.</p>}
    </>
  );
}
