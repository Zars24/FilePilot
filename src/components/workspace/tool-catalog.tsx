"use client";

import { useMemo } from "react";
import { CatalogTabs } from "@/components/workspace/catalog-tabs";
import { ToolCard } from "@/components/workspace/tool-card";
import { useDict } from "@/components/providers/preferences";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { searchTools, type SearchDoc } from "@/features/search";
import { tools, type ToolCategory } from "@/features/registry";

// Display order of the catalog groups. Interactive tools sit above file tools
// so the lighter tasks stay one click away.
export const CATEGORY_ORDER: ToolCategory[] = [
  "text",
  "developer",
  "everyday",
  "pdf",
  "image",
  "document",
];

export function ToolCatalog() {
  const dict = useDict();
  const { query, category } = useWorkspace();

  const docs = useMemo<SearchDoc[]>(
    () =>
      tools.map((tool) => ({
        slug: tool.slug,
        category: tool.category,
        title: dict.tools[tool.slug].title,
        summary: dict.tools[tool.slug].summary,
      })),
    [dict],
  );

  const matched = useMemo(() => new Set(searchTools(query, docs).map((doc) => doc.slug)), [query, docs]);

  const counts = useMemo(
    () =>
      Object.fromEntries([
        ["all", tools.length],
        ...CATEGORY_ORDER.map((cat) => [cat, tools.filter((tool) => tool.category === cat).length]),
      ]) as Record<ToolCategory | "all", number>,
    [],
  );

  const groups = CATEGORY_ORDER.map((cat) => ({
    id: cat,
    title: dict.catalog[cat],
    tools: tools.filter(
      (tool) =>
        tool.category === cat && matched.has(tool.slug) && (category === "all" || category === cat),
    ),
  })).filter((group) => group.tools.length > 0);

  return (
    <section id="tools" aria-labelledby="catalog-heading" className="scroll-mt-24">
      <div className="flex flex-col gap-4 border-b border-ink/80 pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="catalog-heading" className="font-display text-2xl font-semibold tracking-[-0.01em] text-ink">
            {dict.catalog.title}
          </h2>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            {tools.length} {dict.catalog.count}
          </p>
        </div>
        <p className="max-w-[62ch] text-sm leading-relaxed text-muted">{dict.catalog.lead}</p>
        <CatalogTabs counts={counts} />
      </div>

      {groups.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">{dict.catalog.noResults}</p>
      ) : (
        <div>
          {groups.map((group) => (
            <CategoryGroup key={group.id} id={group.id} title={group.title} tools={group.tools} />
          ))}
        </div>
      )}
    </section>
  );
}

function CategoryGroup({
  id,
  title,
  tools: group,
}: {
  id: string;
  title: string;
  tools: (typeof tools)[number][];
}) {
  return (
    <div id={id} className="scroll-mt-24 pt-10">
      <div className="flex items-baseline justify-between gap-4 border-b border-ink/20 pb-2">
        <h3 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">{title}</h3>
        <span className="font-mono text-[11px] tabular-nums text-muted">{group.length}</span>
      </div>
      <ul>
        {/* The gutter number is a display position inside this category, so every
            group starts at 01 and stays contiguous. It is not a tool id: routes,
            slugs and registry identifiers are untouched. */}
        {group.map((tool, index) => (
          <ToolCard key={tool.slug} tool={tool} index={index} />
        ))}
      </ul>
    </div>
  );
}
