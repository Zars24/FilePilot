"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CatalogSearch } from "@/components/workspace/catalog-search";
import { useDict } from "@/components/providers/preferences";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { searchTools, type SearchDoc } from "@/features/search";
import { tools, type Tool, type ToolCategory } from "@/features/registry";

// Same order as the catalog groups, so this rail is a real index of the page.
const CATEGORIES: ToolCategory[] = ["pdf", "image", "audio", "video", "ai", "document", "text", "developer", "everyday"];

// Editorial hero: kicker, display headline, one-line promise, search as the
// primary action, then a category rail that shows the workspace is broader than
// PDF tools. No card, no ornament — the type does the work.
export function Hero() {
  const dict = useDict();
  const { query, category } = useWorkspace();
  const words = dict.app.tagline.split(" ");

  // Live match count next to the field: the catalog itself sits far below the
  // fold, so without this the field looks inert while typing.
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
  const searching = query.trim().length > 0;
  // Same filter chain as the catalog, so the count here always matches the list.
  const matches = useMemo(
    () =>
      searchTools(query, docs)
        .map((doc) => bySlug.get(doc.slug))
        .filter((tool) => tool && (category === "all" || tool.category === category)).length,
    [query, docs, category, bySlug],
  );

  return (
    <section className="relative pt-12 sm:pt-16">
      {/* Texture band: fine dot grid, decorative only. */}
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-x-0 -top-4 h-44" />

      <div className="relative flex flex-col gap-5">
        <p className="inline-flex items-center gap-2.5 font-mono text-meta uppercase tracking-[0.18em] text-accent-text">
          <span aria-hidden="true" className="inline-block h-px w-7 bg-accent" />
          {dict.hero.kicker}
        </p>

        <h1
          aria-label={dict.app.tagline}
          className="max-w-[17ch] font-display text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.02em] text-ink sm:text-[3.5rem]"
        >
          {words.map((word, index) => (
            <span key={`${word}-${index}`} aria-hidden="true">
              <span className="hero-word" style={{ animationDelay: `${index * 45}ms` }}>
                {word}
              </span>
              {index < words.length - 1 ? " " : null}
            </span>
          ))}
        </h1>

        <p className="max-w-[62ch] text-base leading-relaxed text-muted sm:text-lg">{dict.hero.sub}</p>

        <div className="mt-2 flex max-w-2xl flex-col gap-2.5">
          <CatalogSearch size="lg" />
          <div className="flex flex-col gap-1 font-mono text-meta text-muted sm:flex-row sm:items-center sm:gap-2">
            <span>{dict.hero.local}</span>
            <span aria-hidden="true" className="hidden text-rule sm:inline">
              /
            </span>
            {searching ? (
              <a
                href="#tools"
                className="underline decoration-rule underline-offset-4 transition-colors duration-[var(--duration-fast)] hover:text-ink hover:decoration-accent"
              >
                {dict.catalog.results(matches, tools.length)}
              </a>
            ) : (
              <span>
                {tools.length} {dict.catalog.count}
              </span>
            )}
          </div>
        </div>

        <nav aria-label={dict.nav.categories} className="mt-3 border-t border-rule pt-4">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {CATEGORIES.map((cat) => (
              <li key={cat}>
                <Link
                  href={`/#${cat}`}
                  className="group inline-flex items-baseline gap-1.5 rounded-xs text-sm text-muted transition-colors duration-[var(--duration-fast)] hover:text-ink"
                >
                  {dict.nav[cat]}
                  <span className="font-mono text-meta tabular-nums text-muted transition-colors duration-[var(--duration-fast)] group-hover:text-accent-text">
                    {tools.filter((tool) => tool.category === cat).length}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
