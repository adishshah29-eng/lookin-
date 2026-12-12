import Link from "next/link";
import { rupees } from "@/lib/cart";
import { ATTENTION_LABEL, when, type PaymentStatus, type Status } from "@/lib/orders";

export type OrderRowData = {
  id: string; order_number: string; customer_name: string; total: number; payment_method: string;
  payment_status: PaymentStatus; status: Status; created_at: string; needs_attention: string | null; tags: string[];
  order_items: { qty: number }[];
};
export const ORDER_ROW = "id, order_number, customer_name, total, payment_method, payment_status, status, created_at, needs_attention, tags, order_items(qty)";

// Shopify's two badges per order, and its colours: yellow still to do, orange money still due
const PAYMENT: Record<PaymentStatus, [string, string]> = {
  pending: ["Payment pending", "warning"], cod_pending: ["Cash due", "warning"],
  paid: ["Paid", ""], cod_collected: ["Paid", ""], refunded: ["Refunded", ""],
};
const DELIVERY: Record<Status, [string, string]> = {
  pending_payment: ["On hold", ""], placed: ["Unfulfilled", "attention"], packed: ["Packed", "info"],
  shipped: ["Shipped", "info"], delivered: ["Delivered", "success"], cancelled: ["Cancelled", ""],
};

export const PaymentBadge = ({ status }: { status: PaymentStatus }) =>
  <span className={`badge ${PAYMENT[status][1]}`}>{PAYMENT[status][0]}</span>;
export const DeliveryBadge = ({ status }: { status: Status }) =>
  <span className={`badge ${DELIVERY[status][1]}`}>{DELIVERY[status][0]}</span>;

/** Orders as Shopify lists them: one row each, the whole row opens the order. */
export function OrderList({ orders, empty, selectable }: { orders: OrderRowData[]; empty: string; selectable?: boolean }) {
  if (!orders.length) return <p className="hint p-4">{empty}</p>;
  return (
    <>
      <div className={`index-head orders-grid${selectable ? " sel" : ""}`} aria-hidden="true">
        <span>Order</span><span>Date</span><span>Customer</span><span className="money">Total</span>
        <span>Payment</span><span>Fulfilment</span><span>Items</span>
      </div>
      <ul className="index">
        {orders.map((o) => {
          const items = o.order_items.reduce((sum, i) => sum + i.qty, 0);
          return (
            <li key={o.id} className="relative">
              {selectable && <input type="checkbox" name="ids" value={o.id} className="pick" aria-label={`Select ${o.order_number}`} />}
              <Link href={`/admin/orders/${o.id}`} className={`index-row orders-grid${selectable ? " sel" : ""}`}>
                <span className="num">{o.order_number}</span>
                <span className="date">{when(o.created_at)}</span>
                <span className="cust truncate">
                  {o.customer_name}
                  {o.tags.length > 0 && <span className="hint block text-[12px]">{o.tags.join(" · ")}</span>}
                  {o.needs_attention && <span className="error block text-[12px]">{ATTENTION_LABEL[o.needs_attention]?.split(":")[0] ?? o.needs_attention}</span>}
                </span>
                <span className="money">{rupees(o.total)}</span>
                <span className="badges"><PaymentBadge status={o.payment_status} /><DeliveryBadge status={o.status} /></span>
                <span className="items">{items} {items === 1 ? "item" : "items"}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
