import type { Metadata } from "next";
import { ordersOpen } from "@/lib/server";
import { cartData, getShop } from "@/lib/shop";
import { Closed, Rule } from "../parts";
import { CartView } from "./view";

export const metadata: Metadata = { title: "Your cart · Look In", robots: { index: false } };

export default async function Cart() {
  const shop = await getShop();
  return (
    <main className="order">
      <div className="wrap">
        <div className="head">
          <h1>Your cart</h1>
          <Rule />
        </div>
        <div className="narrow">{ordersOpen() ? <CartView data={cartData(shop)} /> : <Closed />}</div>
      </div>
    </main>
  );
}
