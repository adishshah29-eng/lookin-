import type { Metadata } from "next";
import { whatsappLink } from "@/lib/catalogue";
import { getShop } from "@/lib/shop";
import { Rule } from "../parts";
import { Lookup } from "./lookup";

export const metadata: Metadata = { title: "Track your order · Look In", robots: { index: false } };

export default async function Track() {
  const { settings } = await getShop();
  return (
    <main className="order">
      <div className="wrap">
        <div className="head">
          <h1>Track your order</h1>
          <Rule />
          <p>Enter your order number and the mobile number you ordered with.</p>
        </div>
        <div className="narrow">
          <Lookup whatsapp={whatsappLink(String(settings.whatsapp_number))} />
        </div>
      </div>
    </main>
  );
}
