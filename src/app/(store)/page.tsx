import type { Metadata } from "next";
import { homeDescription, pageMeta } from "@/lib/seo";
import { getShop } from "@/lib/shop";
import { HomePage } from "./home";

export async function generateMetadata(): Promise<Metadata> {
  const { settings, products } = await getShop();
  const name: string = settings.shop_name;
  return pageMeta(`${name}: Kurtis for Every Day and Festive Wear`, homeDescription(name, products), "/");
}

export default function Home() {
  return <HomePage />;
}
