import type { Metadata } from "next";
import { Suspense } from "react";
import { whatsappLink } from "@/lib/catalogue";
import { getShop } from "@/lib/shop";
import { Lookup } from "../../track/lookup";

export const metadata: Metadata = { title: "Your order · Look In", robots: { index: false } };

// the order itself is shown only after the phone number matches (see lookupOrder)
export default function OrderPage({ params }: PageProps<"/order/[orderNumber]">) {
  return (
    <main className="order">
      <div className="wrap">
        <div className="head">
          <h1>Order status</h1>
        </div>
        <div className="narrow">
          <Suspense fallback={<p role="status" className="note">Loading…</p>}>
            <Order params={params} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function Order({ params }: { params: PageProps<"/order/[orderNumber]">["params"] }) {
  const [{ orderNumber }, { settings }] = await Promise.all([params, getShop()]);
  const number = /^LI-\d{4,9}$/i.test(orderNumber) ? orderNumber.toUpperCase() : "";
  // a key per order, so moving between orders starts afresh
  return <Lookup key={number} orderNumber={number} whatsapp={whatsappLink(String(settings.whatsapp_number))} />;
}
