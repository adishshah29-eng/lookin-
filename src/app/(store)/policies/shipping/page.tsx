import type { Metadata } from "next";
import Link from "next/link";
import { getShop, rupees } from "@/lib/shop";
import { Doc } from "../../parts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("Shipping policy · Look In", "Delivery, shipping fees and tracking at Look In.", "/policies/shipping");

// shortcut: no dispatch or delivery times until the client gives real ones (ASK.md A11)
export default async function Shipping() {
  const { shipping_fee: fee, free_shipping_threshold: free } = (await getShop()).settings;
  return (
    <Doc title="Shipping policy">
      <h2>Where we deliver</h2>
      <p>We take delivery addresses in India.</p>

      <h2>Shipping fee</h2>
      {/* the same two settings checkout charges from */}
      {fee > 0 ? (
        <p>
          Shipping is {rupees(fee)} per order.{free !== null && ` Orders of ${rupees(free)} or more ship free.`}
        </p>
      ) : (
        <p>Any shipping fee is shown at checkout before you pay.</p>
      )}

      <h2>Delivery time</h2>
      <p>Delivery time depends on your address. <Link href="/contact">Ask us</Link> if you need your kurti by a certain date.</p>

      <h2>Tracking</h2>
      <p>Check your order any time on <Link href="/track">Track your order</Link>. Courier details appear there once the parcel is sent.</p>
    </Doc>
  );
}
