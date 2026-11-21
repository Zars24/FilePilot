import { ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTool, toolMeta, toolSlugs } from "@/features/registry";
import { ToolDetail } from "@/components/workspace/tool-detail";
import { en } from "@/i18n";

// Prerender one static page per tool (blueprint §2.3: derived from the registry).
export function generateStaticParams() {
  return toolSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};
  const copy = en.tools[tool.slug];
  return {
    title: copy.title,
    description: copy.summary,
    alternates: { canonical: `/tools/${tool.slug}/` },
    openGraph: { title: copy.title, description: copy.summary, url: `/tools/${tool.slug}/` },
  };
}

// Without this, an unknown slug cannot be a dynamic param under `output: "export"`.
export const dynamicParams = false;

const transitions = {
  enter: { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" },
  exit: { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" },
} as const;

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  return (
    <ViewTransition {...transitions} default="none">
      <ToolDetail tool={toolMeta(tool)} />
    </ViewTransition>
  );
}
