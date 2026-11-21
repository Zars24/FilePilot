import type { MetadataRoute } from "next";
import { en } from "@/i18n";
import { siteName } from "@/lib/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteName,
    short_name: siteName,
    description: en.meta.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f3f0e9",
    theme_color: "#f3f0e9",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
