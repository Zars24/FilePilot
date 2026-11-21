"use client";

import Link from "next/link";
import { CatalogSearch } from "@/components/workspace/catalog-search";
import { Reveal } from "@/components/ui/reveal";
import { useDict } from "@/components/providers/preferences";
import { tools, type ToolCategory } from "@/features/registry";

// Same order as the catalog groups, so this rail is a real index of the page.
const CATEGORIES: ToolCategory[] = ["text", "developer", "everyday", "pdf", "image", "document"];

// Editorial hero: kicker, display headline, one-line promise, search as the
// primary action, then a category rail that shows the workspace is broader than
// PDF tools. No card, no ornament — the type does the work.
export function Hero() {
  const dict = useDict();

  return (
    <Reveal className="relative pt-12 sm:pt-16">
      {/* Texture band: fine dot grid, decorative only. */}
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-x-0 -top-4 h-44" />

      <div className="relative flex flex-col gap-5">
        <p className="inline-flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-accent-text">
          <span aria-hidden="true" className="inline-block h-px w-7 bg-accent" />
          {dict.app.name}
        </p>

        <h1 className="max-w-[17ch] font-display text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.02em] text-ink sm:text-[3.5rem]">
          {dict.app.tagline}
        </h1>

        <p className="max-w-[62ch] text-base leading-relaxed text-muted sm:text-lg">{dict.hero.sub}</p>

        <div className="mt-2 flex max-w-2xl flex-col gap-2.5">
          <CatalogSearch size="lg" />
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted">
            <span>{dict.hero.local}</span>
            <span aria-hidden="true" className="text-rule">
              ·
            </span>
            <span>
              {tools.length} {dict.catalog.count}
            </span>
          </p>
        </div>

        <nav aria-label={dict.nav.categories} className="mt-3 border-t border-rule pt-4">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {CATEGORIES.map((cat) => (
              <li key={cat}>
                <Link
                  href={`/#${cat}`}
                  className="group inline-flex items-baseline gap-1.5 rounded-[2px] text-sm text-muted transition-colors duration-[120ms] hover:text-ink"
                >
                  {dict.nav[cat]}
                  <span className="font-mono text-[11px] tabular-nums text-muted/70 transition-colors duration-[120ms] group-hover:text-accent-text">
                    {tools.filter((tool) => tool.category === cat).length}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </Reveal>
  );
}
