import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS } from "@/lib/business";
import { getShop } from "@/lib/shop";
import { Doc } from "../../parts";
import { pageMeta } from "@/lib/seo";
import { tracking } from "@/lib/track";

export const metadata: Metadata = pageMeta("Privacy policy · Look In", "What Look In does with your details.", "/policies/privacy");

// Describes what the code actually does. Change this page when what is collected, stored or shared changes.
export default async function Privacy() {
  const name: string = (await getShop()).settings.shop_name;
  return (
    <Doc title="Privacy policy">
      <p>This page says what {name} does with your details. {name} is a brand of {BUSINESS.tradeName} (proprietor {BUSINESS.proprietor}), {BUSINESS.address}, which is responsible for your details.</p>

      <h2>What we collect</h2>
      <p>Only what you type when you order: your name, mobile number, delivery address, email address if you add one, and any note for the shop. We also keep what you ordered, what you paid and the status of the order.</p>

      <h2>Why we use it</h2>
      <p>To deliver your order, to contact you about it, to let you check its status, to keep our records and to stop misuse of the site. We don’t sell your details.</p>

      <h2>Who else receives it</h2>
      <ul>
        <li><b>Razorpay</b>, when you pay online. It receives your name, mobile number and email to take the payment. We receive a payment reference and its result, never your card, bank or UPI details.</li>
        <li><b>The courier</b> that carries your parcel, which needs your name, address and mobile number.</li>
        <li><b>The services that run this website</b> and store its data for us.</li>
        <li><b>Google Maps</b>, if you view the map on the contact page.</li>
        <li><b>WhatsApp or Instagram</b>, if you choose to open one of those links.</li>
        {tracking && <li><b>Google and Meta</b>, only if you accept their cookies. They receive the pages you open, the kurtis you look at or buy with their prices and your order number, and details of your browser and internet address. We don’t send them your name, mobile number, email or delivery address.</li>}
        <li>Authorities, where the law requires it.</li>
      </ul>

      <h2>What stays in your browser</h2>
      <p>Your cart is saved in your browser so it is still there next time. After you order, your mobile number is kept in that browser tab so the order page can show your order. {tracking ? "" : "This site uses no advertising or analytics cookies. "}We count page visits with Vercel Web Analytics, which uses no cookies and does not identify you.</p>
      {tracking && <p>If you press Accept, Google Analytics, Google Ads or the Meta Pixel set cookies that measure visits and show how well our advertisements work. Nothing of theirs loads before that, and the shop works the same if you decline. Change your answer at any time with “Cookie choices” at the bottom of the page.</p>}
      <p>To limit repeated requests, the server briefly notes the internet address they come from.</p>

      <h2>How long we keep it</h2>
      <p>Order records are kept for as long as we need them for the order, our accounts and our legal duties.</p>

      <h2>Your choices</h2>
      <p>You can ask to see, correct or delete your details. <Link href="/contact">Contact us</Link> with your order number. Some records may have to be kept by law.</p>
      <p>For a complaint about how we handle your details, write to our <Link href="/contact#grievance">grievance officer</Link>, {BUSINESS.proprietor}.</p>
    </Doc>
  );
}
