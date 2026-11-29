import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

// Search and AI crawlers wait for the finished page, with its title and tags in the head, instead of
// receiving it in pieces as visitors do (most AI crawlers don't run scripts at all)
const AI_CRAWLERS = "Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|CCBot|meta-externalagent|Amazonbot|DuckAssistBot|Bytespider|MistralAI-User";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // the blog's article files travel with the server, for pages built after the deploy
  outputFileTracingIncludes: { "/**/*": ["./content/blog/*.md"] },
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|${AI_CRAWLERS}`, "i"),
  // product photos are resized in the browser, but a detailed one can still pass the default 1 MB
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // no other site may show the shop or admin inside a frame
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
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
