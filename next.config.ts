import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components intentionally NOT enabled: Forma's authenticated
  // routes depend on per-request cookies (Supabase SSR auth) rather than
  // static prerendering. Revisit only with a Suspense-based design.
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
