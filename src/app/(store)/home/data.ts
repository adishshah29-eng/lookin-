// What every homepage design shows. Only what is true today.
import { whatsappLink } from "@/lib/catalogue";
import { SAMPLE_PRODUCTS } from "@/lib/samples";
import { shopQuestions } from "@/lib/seo";
import { ordersOpen } from "@/lib/server";
import { getShop } from "@/lib/shop";
import { liveServices } from "../parts";

export async function homeData() {
  const { settings, categories, products } = await getShop();
  const samples = process.env.NODE_ENV === "development" && products.length === 0;
  const whatsapp = whatsappLink(String(settings.whatsapp_number));
  const instagram: string | null = String(settings.instagram_url).startsWith("https://") ? settings.instagram_url : null;
  return {
    name: settings.shop_name as string,
    products,
    samples,
    newIn: samples ? SAMPLE_PRODUCTS : products.slice(0, 8),
    featured: categories.filter((c) => c.show_on_home).slice(0, 3),
    whatsapp,
    instagram,
    // only promise what works: tracking comes with ordering, WhatsApp with a number
    services: liveServices(settings.service_strip as string[], ordersOpen(), Boolean(whatsapp), settings.cod_enabled),
    questions: shopQuestions(settings, products, ordersOpen()),
  };
}

export type HomeData = Awaited<ReturnType<typeof homeData>>;
