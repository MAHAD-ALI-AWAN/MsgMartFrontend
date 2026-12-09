import type { NextConfig } from "next";

// The phone app is a plain set of files (no Next.js server): see scripts/build-app.mjs.
const phoneApp = process.env.NEXT_PUBLIC_DIRECT_API === "1";

const nextConfig: NextConfig = {
  ...(phoneApp
    ? { output: "export" as const, trailingSlash: true, images: { unoptimized: true } }
    : { cacheComponents: true, partialPrefetching: true }),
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
