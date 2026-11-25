"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { mimeLabel } from "@/lib/files/mime";
import {
  getTool,
  toolsByCategory,
  type Tool,
  type ToolComponent,
  type ToolMeta,
} from "@/features/registry";

export function ToolDetail({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const ready = tool.status === "ready";
  const textOnly = tool.accepts.length === 1 && tool.accepts[0] === "text/plain";
  const output = dict.tool.outputs[tool.output] ?? tool.output;

  const [Comp, setComp] = useState<ToolComponent | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(ready ? "loading" : "ready");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setComp(null);
    setStatus("loading");

    const loader = getTool(tool.slug)?.load;
    if (!loader) {
      setStatus("error");
      return;
    }

    loader()
      .then((module) => {
        if (cancelled) return;
        setComp(() => module.default);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [ready, tool.slug, attempt]);

  const related = toolsByCategory(tool.category)
    .filter((item) => item.slug !== tool.slug)
    .slice(0, 3);

  return (
    <article className="flex flex-col gap-8">
      <nav aria-label={dict.nav.categories}>
        <Link
          href="/#tools"
          transitionTypes={["nav-back"]}
          className="inline-flex w-fit items-center gap-1.5 rounded-xs text-sm text-muted transition-colors duration-[var(--duration-fast)] hover:text-ink"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          {dict.tool.back}
        </Link>
      </nav>

      <header className="flex flex-col gap-3 border-b border-rule pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href={`/#${tool.category}`}
            transitionTypes={["nav-back"]}
            className="font-mono text-meta uppercase tracking-[0.16em] text-accent-text underline decoration-transparent underline-offset-4 transition-colors duration-[var(--duration-fast)] hover:decoration-accent-text"
          >
            {dict.catalog[tool.category]}
          </Link>
          <span aria-hidden="true" className="h-px w-6 bg-accent/60" />
          {!ready && <Badge tone="soon">{dict.tool.soon}</Badge>}
        </div>

        <h1 className="max-w-[26ch] font-display text-3xl font-semibold leading-[1.08] tracking-[-0.015em] text-ink sm:text-[2.75rem]">
          {label.title}
        </h1>

        <p className="max-w-[62ch] text-base leading-relaxed text-muted">{label.summary}</p>

        {/* One quiet spec line. Each group is a valid dl child; separators are
            borders, never stray elements between dt/dd pairs. */}
        <dl className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-meta uppercase tracking-[0.06em]">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted">{dict.tool.input}</dt>
            <dd className="text-ink">
              {textOnly ? dict.tool.textInput : tool.accepts.map(mimeLabel).join(" / ")}
            </dd>
          </div>
          <div className="flex items-baseline gap-1.5 border-l border-rule pl-4">
            <dt className="text-muted">{dict.tool.output}</dt>
            <dd className="text-ink">{output}</dd>
          </div>
          {!textOnly && (
            <div className="flex items-baseline gap-1.5 border-l border-rule pl-4">
              <dt className="text-muted">{dict.tool.files}</dt>
              <dd className="text-ink">{tool.multiple ? dict.tool.manyFiles : dict.tool.oneFile}</dd>
            </div>
          )}
        </dl>
      </header>

      {ready ? (
        status === "ready" && Comp ? (
          <Comp tool={tool} />
        ) : status === "error" ? (
          <div className="flex flex-col items-start gap-3 border-l-2 border-l-danger py-1 pl-5">
            <h2 className="font-display text-lg font-semibold text-ink">{dict.tool.loadError}</h2>
            <p className="max-w-[60ch] text-sm leading-relaxed text-muted">{dict.tool.loadErrorBody}</p>
            <Button tone="secondary" onClick={() => setAttempt((value) => value + 1)}>
              {dict.states.retry}
            </Button>
          </div>
        ) : (
          <div role="status" className="flex items-center gap-3 py-2">
            <span
              aria-hidden="true"
              className="inline-block size-3.5 animate-spin rounded-full border-2 border-rule border-t-accent-text motion-reduce:animate-none"
            />
            <p className="text-sm text-muted">{dict.states.loading}</p>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2 border-l-2 border-l-accent py-1 pl-5">
          <span className="font-mono text-meta uppercase tracking-[0.08em] text-accent-text">
            {dict.tool.soon}
          </span>
          <h2 className="font-display text-lg font-semibold text-ink">{dict.tool.soonTitle}</h2>
          <p className="max-w-[60ch] text-sm text-muted">{dict.tool.soonBody}</p>
        </div>
      )}

      {ready && related.length > 0 && <RelatedTools tools={related} />}
    </article>
  );
}

function RelatedTools({ tools }: { tools: Tool[] }) {
  const dict = useDict();

  return (
    <section aria-labelledby="related-heading" className="flex flex-col gap-3 border-t border-rule pt-6">
      <h2
        id="related-heading"
        className="font-mono text-meta uppercase tracking-[0.14em] text-muted"
      >
        {dict.tool.related}
      </h2>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => {
          const copy = dict.tools[tool.slug];
          return (
            <li key={tool.slug} className="border-t border-rule">
              <Link
                href={`/tools/${tool.slug}`}
                prefetch={false}
                transitionTypes={["nav-forward"]}
                className="group flex h-full flex-col gap-1.5 py-3.5 transition-colors duration-[var(--duration-fast)] focus-visible:outline-offset-[-2px]"
              >
                <span className="font-display text-base font-semibold leading-snug text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-[var(--duration-fast)] group-hover:decoration-accent">
                  {copy.title}
                </span>
                <span className="text-sm leading-relaxed text-muted">{copy.summary}</span>
                <span className="mt-auto flex items-center gap-1.5 pt-2 font-mono text-meta text-muted transition-colors duration-[var(--duration-fast)] group-hover:text-accent-text">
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
