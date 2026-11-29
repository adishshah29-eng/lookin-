import type { Metadata } from "next";
import { ordersOpen, razorpayKeys } from "@/lib/server";
import { cartData, getShop } from "@/lib/shop";
import { Banner, Closed } from "../parts";
import { CheckoutForm } from "./form";

export const metadata: Metadata = { title: "Checkout · Look In", robots: { index: false } };

export default async function Checkout() {
  const shop = await getShop();
  return (
    <main className="order">
      <Banner title="Checkout" line="No account needed. Prices and stock are checked again when you place the order." />
      <div className="wrap">
        {ordersOpen() ? (
          <CheckoutForm data={cartData(shop)} online={Boolean(razorpayKeys())} />
        ) : (
          <Closed />
        )}
      </div>
    </main>
  );
}
