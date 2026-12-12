import { Loading, Sk } from "@/components/sk";
import type { Metadata } from "next";
import { Suspense } from "react";
import { whatsappLink } from "@/lib/catalogue";
import { ORDER_NUMBER } from "@/lib/orders";
import { getShop } from "@/lib/shop";
import { Banner } from "../../parts";
import { Lookup } from "../../track/lookup";

export const metadata: Metadata = { title: "Your order · Look In", robots: { index: false } };

// the order itself is shown only after the phone number matches (see lookupOrder)
export default function OrderPage({ params }: PageProps<"/order/[orderNumber]">) {
  return (
    <main className="order">
      <Banner title="Your order" />
      <div className="wrap">
        <div className="narrow">
          <Suspense fallback={<Loading><div className="grid gap-3"><Sk w="50%" h={30} /><Sk w="100%" h={90} r={14} /><Sk w="100%" h={90} r={14} /></div></Loading>}>
            <Order params={params} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function Order({ params }: { params: PageProps<"/order/[orderNumber]">["params"] }) {
  const [{ orderNumber }, { settings }] = await Promise.all([params, getShop()]);
  const number = ORDER_NUMBER.test(orderNumber.toUpperCase()) ? orderNumber.toUpperCase() : "";
  // a key per order, so moving between orders starts afresh
  return <Lookup key={number} orderNumber={number} whatsapp={whatsappLink(String(settings.whatsapp_number))} />;
}
