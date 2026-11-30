import type { Metadata } from "next";
import { layoutId } from "@/lib/layouts";
import { homeDescription, pageMeta } from "@/lib/seo";
import { getShop } from "@/lib/shop";
import { HomePage } from "./home";

export async function generateMetadata(): Promise<Metadata> {
  const { settings, products } = await getShop();
  const name: string = settings.shop_name;
  return pageMeta(`${name}: Kurtis for Every Day and Festive Wear`, homeDescription(name, products), "/");
}

// the owner chooses the design on the admin's Design page
export default async function Home() {
  const { settings } = await getShop();
  return <HomePage layout={layoutId(settings.home_layout)} />;
}
