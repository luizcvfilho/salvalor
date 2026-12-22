import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Balsave",
    short_name: "Balsave",
    description: "Controle, patrimônio e evolução.",
    start_url: "/",
    display: "standalone",
    background_color: "#192720",
    theme_color: "#192720",
    icons: [
      { src: "/icons/balsave-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/balsave-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
