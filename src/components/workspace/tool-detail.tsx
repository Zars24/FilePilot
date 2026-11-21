"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, StatusDot } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { mimeLabel } from "@/lib/files/mime";
import { getTool, type ToolMeta, type ToolComponent } from "@/features/registry";

export function ToolDetail({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const ready = tool.status === "ready";

  const [Comp, setComp] = useState<ToolComponent | null>(null);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const loader = getTool(tool.slug)?.load;
    if (!loader) return;
    loader().then((m) => {
      if (!cancelled) setComp(() => m.default);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, tool.slug]);

  return (
    <article className="flex flex-col gap-8">
      <nav aria-label={dict.nav.categories}>
        <Link
          href="/#tools"
          transitionTypes={["nav-back"]}
          className="inline-flex w-fit items-center gap-1.5 rounded-[2px] text-sm text-muted transition-colors duration-[120ms] hover:text-ink"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          {dict.tool.back}
        </Link>
      </nav>

      <header className="flex flex-col gap-3 border-b border-rule pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent-text">
            {dict.catalog[tool.category]}
          </span>
          <span aria-hidden="true" className="h-px w-6 bg-accent/60" />
          {ready ? (
            <Badge tone="accent">
              <StatusDot tone="progress" />
              {dict.tool.ready}
            </Badge>
          ) : (
            <Badge tone="soon">{dict.tool.soon}</Badge>
          )}
        </div>

        <h1 className="max-w-[26ch] font-display text-3xl font-semibold leading-[1.08] tracking-[-0.015em] text-ink sm:text-[2.75rem]">
          {label.title}
        </h1>

        <p className="max-w-[62ch] text-base leading-relaxed text-muted">{label.summary}</p>

        {/* Same four specs as before, demoted to one quiet line so the workspace
            below stays the focus of the page. */}
        <dl className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[11px] uppercase tracking-[0.06em]">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted/70">{dict.tool.input}</dt>
            <dd className="text-ink">{tool.accepts.map(mimeLabel).join(" / ")}</dd>
          </div>
          <span aria-hidden="true" className="text-rule">
            /
          </span>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted/70">{dict.tool.output}</dt>
            <dd className="text-ink">{tool.output}</dd>
          </div>
          <span aria-hidden="true" className="text-rule">
            /
          </span>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted/70">{dict.tool.files}</dt>
            <dd className="text-ink">{tool.multiple ? dict.tool.manyFiles : dict.tool.oneFile}</dd>
          </div>
        </dl>
      </header>

      {ready ? (
        Comp ? (
          <Comp tool={tool} />
        ) : (
          <div className="flex items-center gap-3 border border-rule bg-surface px-5 py-6">
            <span
              aria-hidden="true"
              className="inline-block size-3.5 animate-spin rounded-full border-2 border-rule border-t-accent-text motion-reduce:animate-none"
            />
            <p className="text-sm text-muted">{dict.states.loading}</p>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2 border border-rule border-l-2 border-l-accent bg-surface p-5">
          <span className="inline-flex items-center gap-2">
            <Badge tone="soon">{dict.tool.soon}</Badge>
          </span>
          <h2 className="font-display text-lg font-semibold text-ink">{dict.tool.soonTitle}</h2>
          <p className="max-w-[60ch] text-sm text-muted">{dict.tool.soonBody}</p>
        </div>
      )}
    </article>
  );
}
