import type { NextConfig } from "next";

const pages = process.env.NEXT_PUBLIC_PAGES === "1";

const nextConfig: NextConfig = {
  // Only .tsx pages are exported. The server's POST routes live in route.ts.
  ...(pages ? {
    output: "export",
    trailingSlash: true,
    pageExtensions: ["tsx"],
    images: { unoptimized: true },
  } : {
    cacheComponents: true,
    partialPrefetching: true,
  }),
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
