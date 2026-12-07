import type { MetadataRoute } from "next";

// Lets phones install MsgMart to the home screen and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MsgMart — Chat-to-Shop",
    short_name: "MsgMart",
    description: "Find products and prices by chatting.",
    start_url: "/chats",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
