// A plain summary of the shop for AI assistants (the llms.txt convention).
import { publishedPosts } from "@/lib/posts";
import { llmsText } from "@/lib/seo";
import { ordersOpen, razorpayKeys } from "@/lib/server";
import { getShop, siteUrl } from "@/lib/shop";

export async function GET() {
  const [shop, posts] = await Promise.all([getShop(), publishedPosts()]);
  const ordering = ordersOpen();
  const text = llmsText({ ...shop, posts, siteUrl, ordering, online: ordering && Boolean(razorpayKeys()) });
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
