import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VoleyCat · Control de banquillo",
    short_name: "VoleyCat",
    description: "Anota partidos de voleibol, controla las rotaciones y registra las estadísticas de saque.",
    lang: "es",
    start_url: "/pista",
    scope: "/",
    display: "standalone",
    theme_color: "#5a0852",
    background_color: "#fff7f9",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
