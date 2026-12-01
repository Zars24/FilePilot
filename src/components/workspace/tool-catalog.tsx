"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/primitives";
import { CatalogTabs } from "@/components/workspace/catalog-tabs";
import { ToolCard } from "@/components/workspace/tool-card";
import { useDict } from "@/components/providers/preferences";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { searchTools, type SearchDoc } from "@/features/search";
import { tools, type Tool, type ToolCategory } from "@/features/registry";

// Display order of the catalog groups. PDF leads because it is FilePilot's main
// use case; the rest follow by how often people reach for them.
export const CATEGORY_ORDER: ToolCategory[] = [
  "pdf",
  "image",
  "audio",
  "video",
  "ai",
  "document",
  "text",
  "developer",
  "everyday",
];

export function ToolCatalog() {
  const dict = useDict();
  const { query, category, clear } = useWorkspace();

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

  const bySlug = useMemo(() => new Map<string, Tool>(tools.map((tool) => [tool.slug, tool])), []);

  const ranked = useMemo(() => searchTools(query, docs), [query, docs]);
  const searching = query.trim().length > 0;

  const visible = useMemo(
    () =>
      ranked
        .map((doc) => bySlug.get(doc.slug))
        .filter((tool): tool is Tool => Boolean(tool))
        .filter((tool) => category === "all" || tool.category === category),
    [ranked, bySlug, category],
  );

  const counts = useMemo(
    () =>
      Object.fromEntries([
        ["all", tools.length],
        ...CATEGORY_ORDER.map((cat) => [cat, tools.filter((tool) => tool.category === cat).length]),
      ]) as Record<ToolCategory | "all", number>,
    [],
  );

  const groups = useMemo(() => {
    if (searching) {
      if (visible.length === 0) return [];
      return [
        {
          id: "search-results",
          title:
            category === "all"
              ? dict.catalog.searchResults
              : `${dict.catalog.searchResults} · ${dict.catalog[category]}`,
          tools: visible,
        },
      ];
    }

    return CATEGORY_ORDER.map((cat) => ({
      id: cat,
      title: dict.catalog[cat],
      tools: visible.filter((tool) => tool.category === cat),
    })).filter((group) => group.tools.length > 0);
  }, [searching, visible, category, dict]);

  const filtering = searching || category !== "all";
  const shown = groups.reduce((total, group) => total + group.tools.length, 0);

  return (
    <section id="tools" aria-labelledby="catalog-heading" className="scroll-mt-24">
      <div className="flex flex-col gap-4 pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="catalog-heading" className="font-display text-2xl font-semibold tracking-[-0.01em] text-ink">
            {dict.catalog.title}
          </h2>
        </div>
        <p className="max-w-[62ch] text-sm leading-relaxed text-muted">{dict.catalog.lead}</p>
      </div>

      {/* Filters stay reachable while the list scrolls. `top-14/16` matches the
          sticky header height so the two bars stack without a gap. */}
      <div className="sticky top-14 z-30 -mx-4 border-y border-rule bg-canvas/95 px-4 py-3 backdrop-blur-sm supports-[backdrop-filter]:bg-canvas/80 sm:top-16 sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="min-w-0 lg:flex-1">
            <CatalogTabs counts={counts} />
          </div>

          <div className="flex items-center justify-between gap-3 lg:shrink-0 lg:justify-end">
            <p aria-live="polite" className="font-mono text-meta text-muted tabular-nums">
              {filtering ? dict.catalog.results(shown, tools.length) : `${tools.length} ${dict.catalog.count}`}
            </p>
            {filtering && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex min-h-11 items-center rounded-xs px-1.5 text-meta text-muted underline decoration-rule underline-offset-4 transition-colors duration-[var(--duration-fast)] hover:text-ink hover:decoration-accent sm:min-h-8"
              >
                {dict.catalog.reset}
              </button>
            )}
          </div>
        </div>
      </div>

      <div id="tools-list">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm text-muted">{dict.catalog.noResults}</p>
            <p className="max-w-[44ch] text-sm text-muted">{dict.catalog.emptyHint}</p>
            <Button tone="secondary" onClick={clear}>
              {dict.catalog.reset}
            </Button>
          </div>
        ) : (
          groups.map((group, index) => (
            <CategoryGroup
              key={group.id}
              id={group.id}
              title={group.title}
              tools={group.tools}
              lead={index === 0 && !searching}
            />
          ))
        )}
      </div>
    </section>
  );
}

function CategoryGroup({
  id,
  title,
  tools: group,
  lead = false,
}: {
  id: string;
  title: string;
  tools: Tool[];
  /** The first group gets a heavier masthead so the page is not one flat rhythm. */
  lead?: boolean;
}) {
  return (
    <div id={id} className="scroll-mt-40 pt-10">
      <div className="flex items-baseline justify-between gap-4 border-b border-ink/20 pb-2">
        <h3
          className={
            lead
              ? "font-display text-xl font-semibold tracking-[-0.01em] text-ink"
              : "font-display text-lg font-semibold tracking-[-0.01em] text-ink"
          }
        >
          {title}
        </h3>
        <span className="font-mono text-meta tabular-nums text-muted">{group.length}</span>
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
