import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Jericho Breakers", short_name: "Jericho",
    description: "The Jericho Breakers choir community.", start_url: "/", scope: "/",
    display: "standalone", display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary", background_color: "#f7fbf8", theme_color: "#087f5b",
    categories: ["music", "social"],
    icons: [
      { src: "/brand/jericho-crest.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/jericho-crest.svg", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/jericho-crest.svg", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ],
    shortcuts: [
      { name: "Gallery", short_name: "Gallery", url: "/gallery", icons: [{ src: "/brand/jericho-crest.svg", sizes: "192x192" }] },
      { name: "Events", short_name: "Events", url: "/events", icons: [{ src: "/brand/jericho-crest.svg", sizes: "192x192" }] },
      { name: "Member sign in", short_name: "Members", url: "/member", icons: [{ src: "/brand/jericho-crest.svg", sizes: "192x192" }] }
    ]
  };
}