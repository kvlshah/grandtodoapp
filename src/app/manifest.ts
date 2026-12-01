import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GrandTodoApp",
    short_name: "GrandTodoApp",
    description: "Your to-dos, on the map.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1d2e",
    theme_color: "#0b1d2e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
