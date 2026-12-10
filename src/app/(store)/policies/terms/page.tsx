import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { getShop } from "@/lib/shop";
import { Doc } from "../../parts";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("Terms and conditions · Look In", "The terms for ordering from Look In.", "/policies/terms");

// shortcut: a draft that describes how the site works; the owner must confirm it before taking real payments (ASK.md A12)
export default async function Terms() {
  const name: string = (await getShop()).settings.shop_name;
  return (
    <Doc title="Terms and conditions">
      <p>These terms apply when you use this website or order from {name}. By ordering, you agree to them.</p>
      <p>{name} is a brand of {BUSINESS.tradeName}, a sole proprietorship of {BUSINESS.proprietor} (GSTIN {BUSINESS.gstin}), {BUSINESS.address}. {BUSINESS.tradeName} is the seller of every product on this website.</p>

      <h2>Ordering</h2>
      <ul>
        <li>You can order without an account. Please give a correct name, mobile number and delivery address.</li>
        <li>Prices are in Indian rupees and include all taxes (GST). Price, stock and shipping are checked again when you place the order.</li>
        <li>An order paid online is placed once the payment is confirmed. A cash on delivery order is placed straight away.</li>
        <li>If we can’t supply something you ordered, we will contact you and refund anything you paid for it.</li>
      </ul>

      <h2>Payment</h2>
      <p>You can pay online through Razorpay. Cash on delivery is offered only on the kurtis and orders where checkout shows it. We do not see or store your card, bank or UPI details.</p>

      <h2>Photos and sizes</h2>
      <p>Colours can look a little different from one screen to another. Please check the <Link href="/size-guide">size guide</Link> before ordering.</p>

      <h2>Delivery, exchanges and refunds</h2>
      <p>See our <Link href="/policies/shipping">shipping policy</Link> and <Link href="/policies/refund-exchange">exchange and refund policy</Link>.</p>

      <h2>Using this website</h2>
      <p>Don’t misuse the site, try to get into other people’s orders, or place orders you don’t mean to receive. We may cancel such orders.</p>
      <p>The photos and words here belong to {name} or are used with permission. Please don’t copy them.</p>

      <h2>Complaints</h2>
      <p>Our <Link href="/contact#grievance">grievance officer</Link> acknowledges every complaint within 48 hours and resolves it within one month of receiving it.</p>

      <h2>Changes and questions</h2>
      <p>We may update these terms. The version on this page applies to new orders. These terms are governed by the laws of India, and the courts of Mumbai have jurisdiction. To ask about them, <Link href="/contact">contact us</Link>.</p>
    </Doc>
  );
}
