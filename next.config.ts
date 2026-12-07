import type { NextConfig } from "next";

import { privateDevOriginPatterns } from "./lib/games/aura-flow/network";

const nextConfig: NextConfig = {
  // Aura Flow: los celulares abren el servidor de desarrollo por la IP de la red local.
  allowedDevOrigins: privateDevOriginPatterns(),
  cacheComponents: true,
  partialPrefetching: true,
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
