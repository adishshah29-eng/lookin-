import type { Metadata } from "next";
import { ordersOpen } from "@/lib/server";
import { cartData, getShop } from "@/lib/shop";
import { Banner, Closed, MoreKurtis } from "../parts";
import { CartView } from "./view";

export const metadata: Metadata = { title: "Your cart · Look In", robots: { index: false } };

export default async function Cart() {
  const shop = await getShop();
  return (
    <main className="order cart-page">
      <Banner title="Your cart" />
      <div className="wrap">
        {ordersOpen() ? <CartView data={cartData(shop)} /> : <Closed />}
        <MoreKurtis products={shop.products} />
      </div>
    </main>
  );
}
