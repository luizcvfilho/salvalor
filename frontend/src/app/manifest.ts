import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SalValor",
    short_name: "SalValor",
    description: "Controle, patrimônio e evolução.",
    start_url: "/",
    display: "standalone",
    background_color: "#111827",
    theme_color: "#111827",
    icons: [
      { src: "/icons/salvalor-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/salvalor-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
