import Link from "next/link";
import { rupees } from "@/lib/cart";
import { ATTENTION_LABEL, STATUS_LABEL, when, type Status } from "@/lib/orders";

export type OrderRowData = {
  id: string; order_number: string; customer_name: string; total: number; payment_method: string;
  status: Status; created_at: string; needs_attention: string | null;
};
export const ORDER_ROW = "id, order_number, customer_name, total, payment_method, status, created_at, needs_attention";

export function OrderRow({ order: o }: { order: OrderRowData }) {
  return (
    <li className="card !p-0">
      <Link href={`/admin/orders/${o.id}`} className="grid gap-1 p-3">
        <span className="flex items-center justify-between gap-3">
          <b>{o.order_number} · {o.customer_name}</b>
          <b className="tabular-nums">{rupees(o.total)}</b>
        </span>
        <span className="flex items-center justify-between gap-3">
          <span className="hint">{when(o.created_at)} · {o.payment_method === "cod" ? "Cash on delivery" : "Online"}</span>
          <span className={`badge ${o.status}`}>{STATUS_LABEL[o.status]}</span>
        </span>
        {o.needs_attention && <span className="error text-[13px]">{ATTENTION_LABEL[o.needs_attention] ?? o.needs_attention}</span>}
      </Link>
    </li>
  );
}
