import type { Metadata } from "next";
import { whatsappLink } from "@/lib/catalogue";
import { getShop } from "@/lib/shop";
import { Banner } from "../parts";
import { Lookup } from "./lookup";

export const metadata: Metadata = { title: "Track your order · Look In", robots: { index: false } };

export default async function Track() {
  const { settings } = await getShop();
  return (
    <main className="order">
      <Banner title="Track your order" line="Enter your order number and the mobile number you ordered with." />
      <div className="wrap">
        <div className="narrow">
          <Lookup whatsapp={whatsappLink(String(settings.whatsapp_number))} />
        </div>
      </div>
    </main>
  );
}
