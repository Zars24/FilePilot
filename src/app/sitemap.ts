import type { MetadataRoute } from "next";
import { tools } from "@/features/registry";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: new URL("/", siteUrl).href, changeFrequency: "monthly", priority: 1 },
    ...tools.map((tool) => ({
      url: new URL(`/tools/${tool.slug}/`, siteUrl).href,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
