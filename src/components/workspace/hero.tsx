"use client";

import Link from "next/link";
import { CatalogSearch } from "@/components/workspace/catalog-search";
import { useDict } from "@/components/providers/preferences";
import { tools, type ToolCategory } from "@/features/registry";

// Same order as the catalog groups, so this rail is a real index of the page.
const CATEGORIES: ToolCategory[] = ["pdf", "image", "document", "text", "developer", "everyday"];

// Editorial hero: kicker, display headline, one-line promise, search as the
// primary action, then a category rail that shows the workspace is broader than
// PDF tools. No card, no ornament — the type does the work.
export function Hero() {
  const dict = useDict();
  const words = dict.app.tagline.split(" ");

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
            <span>
              {tools.length} {dict.catalog.count}
            </span>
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
