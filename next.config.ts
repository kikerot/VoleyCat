import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components: la caché es explícita ("use cache"). Esta app es
  // offline-first y todos los datos viven en el dispositivo, así que no
  // necesitamos caché de servidor.
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [{
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
    }];
  },
  experimental: {
    // La UI es 100% cliente (IndexedDB/localStorage) para funcionar sin red
    // en el pabellón. No hay navegaciones que esperen datos de servidor, así
    // que la validación de "instant navigation" no aporta nada aquí.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
