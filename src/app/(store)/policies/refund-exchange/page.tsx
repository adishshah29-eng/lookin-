import type { Metadata } from "next";
import Link from "next/link";
import { published } from "@/lib/catalogue";
import { getShop } from "@/lib/shop";
import { Doc } from "../../parts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("Exchange and refund policy · Look In", "Exchanges, cancellations and refunds at Look In.", "/policies/refund-exchange");

/** The policy itself is the owner's text from Settings; days and conditions are never written here. */
export default async function RefundExchange() {
  const policy = published((await getShop()).settings.exchange_policy);
  return (
    <Doc title="Exchange and refund policy">
      <h2>Exchanges and returns</h2>
      <p className="lines-kept">{policy || "Our exchange and return policy is being finalised. Please ask us about it before you order."}</p>

      <h2>Cancelling an order</h2>
      <p>If you want to cancel, <Link href="/contact">contact us</Link> as soon as possible with your order number.</p>

      <h2>Refunds</h2>
      <p>When we refund an online payment, it goes back through Razorpay to the way you paid. Your bank decides how long it takes to show.</p>
      <p>If money left your account but your order isn’t shown as placed, contact us with the payment reference. Please don’t pay a second time before we have checked.</p>

      <h2>How to ask</h2>
      <p><Link href="/contact">Contact us</Link> with your order number and the mobile number you ordered with.</p>
    </Doc>
  );
}
