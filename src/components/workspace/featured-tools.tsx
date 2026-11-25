"use client";

import Link from "next/link";
import { cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { featuredSlugs, getTool } from "@/features/registry";

// A deliberately different treatment from the catalog rows: a lead pick with
// room to breathe, then two ruled siblings. "Start here" is a curated
// shortlist, not a ranking.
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
        <span className="font-mono text-meta uppercase tracking-[0.14em] text-muted">
          {dict.featured.note}
        </span>
      </div>

      <ul className="grid border-b border-rule sm:grid-cols-2">
        {featured.map((tool, index) => {
          const label = dict.tools[tool.slug];
          const lead = index === 0;
          return (
            <li
              key={tool.slug}
              className={cx(
                lead ? "sm:col-span-2" : "border-t border-rule",
                index === 1 && "sm:border-r sm:border-rule",
              )}
            >
              <Link
                href={`/tools/${tool.slug}`}
                prefetch={false}
                transitionTypes={["nav-forward"]}
                className={cx(
                  "group flex h-full flex-col gap-2 transition-colors duration-[var(--duration-fast)]",
                  "hover:bg-rule/15 focus-visible:outline-offset-[-2px]",
                  lead ? "gap-3 p-5 sm:p-6" : "p-5",
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono text-meta tabular-nums text-muted" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {tool.status !== "ready" && <span className="font-mono text-meta uppercase tracking-[0.08em] text-accent-text">{dict.tool.soon}</span>}
                </span>

                <span
                  className={cx(
                    "font-display font-semibold leading-snug text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-[var(--duration-fast)] group-hover:decoration-accent",
                    lead ? "text-xl sm:text-2xl" : "text-lg",
                  )}
                >
                  {label.title}
                </span>

                <span className={cx("leading-relaxed text-muted", lead ? "max-w-[52ch] text-base" : "text-sm")}>
                  {label.summary}
                </span>

                <span className="mt-auto flex items-center gap-1.5 pt-3 font-mono text-meta text-muted transition-colors duration-[var(--duration-fast)] group-hover:text-accent-text">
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
