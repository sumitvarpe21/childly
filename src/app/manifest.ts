import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "childly — Intentional Short-Form Video for Kids",
    short_name: "childly",
    description:
      "Parent-controlled weekly schedule & strict content filtering for YouTube Shorts and Instagram Reels.",
    start_url: "/watch",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFBF2",
    theme_color: "#F59E0B",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
