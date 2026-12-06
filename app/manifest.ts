import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Emmanuel Farm Baptist Church",
    short_name: "EFBC",
    description: "A Burmese Chin congregation in Star City, Arkansas. Worship in English and Chin.",
    start_url: "/",
    display: "standalone",
    background_color: "#040609",
    theme_color: "#040609",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
