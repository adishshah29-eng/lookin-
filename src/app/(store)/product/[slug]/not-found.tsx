import Link from "next/link";
import { getShop } from "@/lib/shop";
import { Banner, MoreKurtis } from "../../parts";

export default async function NotFound() {
  const { products } = await getShop();
  return (
    <>
      <Banner title="This kurti isn’t available" line="It may have been taken down, or the link has a typo.">
        <div className="buttons more"><Link href="/shop" className="btn">See all kurtis</Link></div>
      </Banner>
      <div className="wrap pb-[var(--space)]"><MoreKurtis products={products} title="Kurtis in the shop now" /></div>
    </>
  );
}
