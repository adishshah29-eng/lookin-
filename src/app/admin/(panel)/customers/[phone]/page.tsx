import { notFound } from "next/navigation";
import { pageDb } from "@/lib/admin";
import { rupees } from "@/lib/cart";
import { whatsappLink } from "@/lib/catalogue";
import { isPhone } from "@/lib/customers";
import { when } from "@/lib/orders";
import { ActionForm } from "../../../action-form";
import { ORDER_ROW, OrderList, type OrderRowData } from "../../orders/row";
import { PageHead } from "../../page-head";
import { saveCustomer } from "../actions";

export default async function Customer({ params }: PageProps<"/admin/customers/[phone]">) {
  const { phone } = await params;
  if (!isPhone(phone)) notFound();
  const db = await pageDb();
  const [summary, orders, last] = await Promise.all([
    db.from("customer_summary").select("*").eq("phone", phone).maybeSingle(),
    db.from("orders").select(ORDER_ROW).eq("phone", phone).neq("status", "pending_payment").order("created_at", { ascending: false }).limit(100),
    db.from("orders").select("address_line1, address_line2, city, state, pincode, email").eq("phone", phone).order("created_at", { ascending: false }).limit(1),
  ]);
  const error = summary.error ?? orders.error ?? last.error;
  if (error) throw new Error(`Could not load the customer: ${error.message}`);
  const c = summary.data;
  if (!c) notFound();
  const a = last.data?.[0];
  const address = a ? [a.address_line1, a.address_line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join("\n") : "";
  const chat = whatsappLink(phone, `Hi ${c.name}, `);

  return (
    <>
      <PageHead title={c.name} back={["/admin/customers", "Customers"]} sub={`${phone} · customer since ${when(c.first_order)}`}
        actions={chat ? <a href={chat} target="_blank" rel="noopener" className="ghost">Message on WhatsApp</a> : undefined} />
      <div className="layout">
        <div className="grid min-w-0 content-start gap-4">
          <dl className="card metrics">
            {[["Orders", c.orders], ["Spent", rupees(c.spent)], ["Average order", c.orders ? rupees(Math.round(c.spent / c.orders)) : "—"]].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end"><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <section className="card flush">
            <h2 className="px-4 pt-4 pb-3">Orders</h2>
            <OrderList orders={(orders.data ?? []) as unknown as OrderRowData[]} empty="No orders." />
          </section>
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <section className="card grid gap-2">
            <h2>Notes and tags</h2>
            <ActionForm key={`${c.notes}|${c.tags.join(",")}`} action={saveCustomer.bind(null, phone)} className="grid gap-2">
              <textarea name="notes" rows={3} defaultValue={c.notes} maxLength={1000} aria-label="Notes about this customer (only you see these)" placeholder="Only you see these" />
              <input name="tags" defaultValue={c.tags.join(", ")} maxLength={300} aria-label="Tags, separated by commas" placeholder="vip, wholesale" />
              <button className="ghost justify-self-end">Save</button>
            </ActionForm>
          </section>
          <section className="card grid gap-1">
            <h2>Contact</h2>
            <a href={`tel:+91${phone}`} className="plain">Call {phone}</a>
            {(a?.email) && <p className="hint">{a.email}</p>}
            {address && <address className="mt-2 whitespace-pre-line not-italic">{address}</address>}
          </section>
        </div>
      </div>
    </>
  );
}
