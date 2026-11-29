// Where to report a security problem (RFC 9116).
import { cacheLife } from "next/cache";
import { securityText } from "@/lib/seo";
import { getShop, siteUrl } from "@/lib/shop";

/** The file must say when it stops being current: half a year ahead, moved on each day. */
async function expiry() {
  "use cache";
  cacheLife("days");
  return new Date(Date.now() + 180 * 86_400_000);
}

export async function GET() {
  const [{ settings }, expires] = await Promise.all([getShop(), expiry()]);
  const text = securityText({ email: settings.contact_email, siteUrl, expires });
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
