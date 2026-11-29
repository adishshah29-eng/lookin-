import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
