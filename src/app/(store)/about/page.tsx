import type { Metadata } from "next";
import Link from "next/link";
import { getShop } from "@/lib/shop";
import { Doc } from "../parts";

export const metadata: Metadata = { title: "About · Look In", description: "Look In is a kurti shop." };

// shortcut: only what is known to be true; the shop's own story replaces this when the client sends it (ASK.md A6)
export default async function About() {
  const { settings } = await getShop();
  return (
    <Doc title={`About ${settings.shop_name}`}>
      <p>{settings.shop_name} is a kurti shop: easy cottons for work days, richer pieces for festive ones.</p>
      <p>Choose a kurti, check your size against its size guide, and ask us if you are unsure.</p>
      <div className="buttons more">
        <Link href="/shop" className="btn">See all kurtis</Link>
        <Link href="/contact" className="btn outline">Contact us</Link>
      </div>
    </Doc>
  );
}
