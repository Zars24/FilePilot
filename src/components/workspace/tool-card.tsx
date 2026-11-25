"use client";

import Link from "next/link";
import { Badge, cx } from "@/components/ui/primitives";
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
  // Paste-first tools (text, developer, calculators) are not file uploads even
  // though the registry lists text/plain as their accepted type.
  const textOnly = meta.accepts.length === 1 && meta.accepts[0] === "text/plain";
  const output = dict.tool.outputs[meta.output] ?? meta.output;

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
          "sm:grid-cols-[2.5rem_minmax(0,1fr)] sm:gap-x-5 sm:py-5",
          "transition-colors duration-[var(--duration-fast)] hover:bg-rule/20 focus-visible:outline-offset-[-2px]",
        )}
      >
        <span className="pt-1 font-mono text-meta tabular-nums text-muted" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>

        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-[1.0625rem] font-semibold leading-snug text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors duration-[var(--duration-fast)] group-hover:decoration-accent">
              {label.title}
            </span>
            {!ready && <Badge tone="soon">{dict.tool.soon}</Badge>}
          </span>

          <span className="max-w-[64ch] text-sm leading-relaxed text-muted">{label.summary}</span>

          {/* Input/output specs: still there, but quieter than name and summary. */}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-meta uppercase tracking-[0.06em] text-muted">
            <span>{textOnly ? dict.tool.textInput : meta.accepts.map(mimeLabel).join(" · ")}</span>
            {!textOnly && (
              <>
                <span aria-hidden="true" className="text-rule">
                  /
                </span>
                <span>{meta.multiple ? dict.tool.manyFiles : dict.tool.oneFile}</span>
              </>
            )}
            <span aria-hidden="true" className="text-rule">
              /
            </span>
            <span>{output}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}
