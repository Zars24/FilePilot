"use client";

import Link from "next/link";
import { Badge, StatusDot, cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { featuredSlugs, getTool } from "@/features/registry";

// A deliberately different treatment from the catalog rows: three editorial
// picks on one ruled panel, each numbered. "Start here" is a curated shortlist,
// not a ranking.
export function FeaturedTools() {
  const dict = useDict();
  const featured = featuredSlugs
    .map((slug) => getTool(slug))
    .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));

  return (
    <section aria-labelledby="featured-heading" className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ink/80 pb-3">
        <h2 id="featured-heading" className="font-display text-xl font-semibold text-ink">
          {dict.featured.label}
        </h2>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          {dict.featured.note}
        </span>
      </div>

      <ul className="grid gap-px overflow-hidden border-x border-b border-rule bg-rule sm:grid-cols-3">
        {featured.map((tool, index) => {
          const label = dict.tools[tool.slug];
          return (
            <li key={tool.slug} className="bg-surface">
              <Link
                href={`/tools/${tool.slug}`}
                prefetch={false}
                transitionTypes={["nav-forward"]}
                className={cx(
                  "group flex h-full flex-col gap-2 p-5 transition-colors duration-[120ms]",
                  "hover:bg-canvas focus-visible:outline-offset-[-2px]",
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] tabular-nums text-muted" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Badge tone={tool.status === "ready" ? "accent" : "soon"}>
                    {tool.status === "ready" ? (
                      <>
                        <StatusDot tone="progress" />
                        {dict.tool.ready}
                      </>
                    ) : (
                      dict.tool.soon
                    )}
                  </Badge>
                </span>

                <span className="font-display text-lg font-semibold leading-snug text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-[120ms] group-hover:decoration-accent">
                  {label.title}
                </span>

                <span className="text-sm leading-relaxed text-muted">{label.summary}</span>

                <span className="mt-auto flex items-center gap-1.5 pt-3 font-mono text-[11px] text-muted transition-colors duration-[120ms] group-hover:text-accent-text">
                  {dict.featured.open}
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M3 8h10m0 0L9 4m4 4l-4 4" />
                  </svg>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
