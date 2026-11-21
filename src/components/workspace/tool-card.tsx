"use client";

import Link from "next/link";
import { Badge, StatusDot, cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { mimeLabel } from "@/lib/files/mime";
import { toolMeta, type Tool } from "@/features/registry";

// A catalog row (not a floating card): mono index gutter, hairline rule, title in
// the display face, one short summary, and the file specs demoted to a quiet
// secondary line. The whole row is one link; locked tools still lead to an
// honest "coming soon" page, never a dead 404 (§5.7).
export function ToolCard({ tool, index }: { tool: Tool; index: number }) {
  const dict = useDict();
  const meta = toolMeta(tool);
  const label = dict.tools[tool.slug];
  const ready = tool.status === "ready";

  const statusBadge = (
    <Badge tone={ready ? "accent" : "soon"}>
      {ready ? (
        <>
          <StatusDot tone="progress" />
          {dict.tool.ready}
        </>
      ) : (
        dict.tool.soon
      )}
    </Badge>
  );

  return (
    <li>
      <Link
        href={`/tools/${tool.slug}`}
        // Static export writes the dynamic-route RSC payload under a nested path
        // while the client prefetches a dotted one, so prefetch would 404.
        prefetch={false}
        transitionTypes={["nav-forward"]}
        className={cx(
          "group grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 border-b border-rule py-4 pr-2",
          "sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:gap-x-5 sm:py-5",
          "transition-colors duration-[120ms] hover:bg-rule/20 focus-visible:outline-offset-[-2px]",
        )}
      >
        <span className="pt-1 font-mono text-[11px] tabular-nums text-muted" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>

        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-display text-[1.0625rem] font-semibold leading-snug text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-[120ms] group-hover:decoration-accent">
              {label.title}
            </span>
            <span className="shrink-0 sm:hidden">{statusBadge}</span>
          </span>

          <span className="max-w-[64ch] text-sm leading-relaxed text-muted">{label.summary}</span>

          {/* File specs: still there, but quieter than the name and summary. */}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted/80">
            <span>{meta.accepts.map(mimeLabel).join(" · ")}</span>
            <span aria-hidden="true" className="text-rule">
              /
            </span>
            <span>{meta.multiple ? dict.tool.manyFiles : dict.tool.oneFile}</span>
            <span aria-hidden="true" className="text-rule">
              /
            </span>
            <span>{meta.output}</span>
          </span>
        </span>

        <span className="hidden justify-self-end pt-1 sm:col-start-3 sm:row-start-1 sm:flex">
          {statusBadge}
        </span>
      </Link>
    </li>
  );
}
