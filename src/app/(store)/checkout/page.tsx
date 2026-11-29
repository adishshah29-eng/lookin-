import type { Metadata } from "next";
import { ordersOpen, razorpayKeys } from "@/lib/server";
import { cartData, getShop } from "@/lib/shop";
import { whatsappLink } from "@/lib/catalogue";
import { Closed, Rule } from "../parts";
import { CheckoutForm } from "./form";

export const metadata: Metadata = { title: "Checkout · Look In", robots: { index: false } };

export default async function Checkout() {
  const shop = await getShop();
  return (
    <main className="order">
      <div className="wrap">
        <div className="head">
          <h1>Checkout</h1>
          <Rule />
        </div>
        {ordersOpen() ? (
          <CheckoutForm data={cartData(shop)} online={Boolean(razorpayKeys())}
            whatsapp={whatsappLink(String(shop.settings.whatsapp_number))} />
        ) : (
          <Closed />
        )}
      </div>
    </main>
  );
}
