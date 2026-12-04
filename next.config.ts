import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

// Search and AI crawlers wait for the finished page, with its title and tags in the head, instead of
// receiving it in pieces as visitors do (most AI crawlers don't run scripts at all)
const AI_CRAWLERS = "Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|CCBot|meta-externalagent|Amazonbot|DuckAssistBot|Bytespider|MistralAI-User";

const origin = (url?: string) => (url ? new URL(url).origin : "");
// the shop's own address, worked out as in src/lib/shop.ts
const ownOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : origin(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000";

// Where pages may load things from: the shop itself, Razorpay's payment window, the product photos and the
// map on the contact page. Anything new from another site must be added here, or the browser blocks it.
// shortcut: scripts written into the page stay allowed, as Next writes its own; forbidding them needs a
// fresh page for every visitor (node_modules/next/dist/docs, "content-security-policy")
const dev = process.env.NODE_ENV === "development";
const razorpay = "https://*.razorpay.com";
// Google Analytics, Google Ads and the Meta Pixel (src/lib/track.ts): allowed only once an ID is set
const google = process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const googleAds = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const meta = process.env.NEXT_PUBLIC_META_PIXEL_ID;
const googleHosts = "https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com";
const adHosts = "https://www.google.com https://www.google.co.in https://www.googleadservices.com https://googleads.g.doubleclick.net https://*.g.doubleclick.net https://pagead2.googlesyndication.com";
const when = (id: string | undefined, hosts: string) => (id ? ` ${hosts}` : "");
const scripts = when(google, "https://*.googletagmanager.com") + when(googleAds, "https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com") + when(meta, "https://connect.facebook.net");
const beacons = when(google, googleHosts) + when(googleAds, adHosts) + when(meta, "https://www.facebook.com https://connect.facebook.net");
const frames = when(googleAds, "https://td.doubleclick.net https://www.googletagmanager.com") + when(meta, "https://www.facebook.com");

const contentPolicy = [
  "default-src 'self'",
  // development only: React's error details, and the analytics script Vercel serves itself when live
  `script-src 'self' 'unsafe-inline' ${razorpay}${dev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}${scripts}`,
  `style-src 'self' 'unsafe-inline' ${razorpay}`,
  `img-src 'self' data: blob: ${razorpay} ${origin(process.env.NEXT_PUBLIC_SUPABASE_URL)}${beacons}`,
  `font-src 'self' data: ${razorpay}`,
  `connect-src 'self' ${razorpay}${beacons}`,
  `frame-src ${razorpay} https://www.google.com${frames}`,
  `form-action 'self' ${razorpay}${when(meta, "https://www.facebook.com")}`,
  "object-src 'none'",
  "base-uri 'self'",
  // no other site may show the shop or admin inside a frame
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // the blog's article files travel with the server, for pages built after the deploy
  outputFileTracingIncludes: { "/**/*": ["./content/blog/*.md"] },
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|${AI_CRAWLERS}`, "i"),
  // product photos are resized in the browser, but a detailed one can still pass the default 1 MB
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentPolicy },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        // otherwise Vercel lets any site's scripts read the pages it serves ready-made
        { key: "Access-Control-Allow-Origin", value: ownOrigin },
      ],
    },
  ],
  images: {
    // shortcut: a NAT64 network makes Supabase look like a private address, which Next's image resizer
    // refuses, so in development the browser loads photos directly. The live site resizes as usual.
    unoptimized: process.env.NODE_ENV === "development",
    qualities: [75, 90],
    // product photos in Supabase Storage
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/**`)]
      : [],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
