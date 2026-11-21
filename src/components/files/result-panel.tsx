"use client";

import { useCallback } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { mimeLabel } from "@/lib/files/mime";
import type { ToolResult } from "@/components/files/use-tool";

// Copy pending central i18n keys (reported, not added here): results.title,
// results.ready, results.download, results.downloadAll, results.startAgain.
const COPY = {
  title: "Results",
  download: "Download",
  downloadAll: "Download all",
  startAgain: "Start again",
} as const;

type ResultPanelProps = {
  results: ToolResult[];
  onReset: () => void;
};

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next task so Safari has time to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function ResultPanel({ results, onReset }: ResultPanelProps) {
  const onDownloadAll = useCallback(async () => {
    for (const [i, r] of results.entries()) {
      if (i > 0) await new Promise((res) => setTimeout(res, 200));
      downloadBlob(r.blob, r.name);
    }
  }, [results]);

  if (results.length === 0) return null;

  return (
    <Panel className="flex flex-col gap-3 p-5">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {results.length} {COPY.title.toLowerCase()}
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-ink">{COPY.title}</h3>
        <span className="font-mono text-[11px] tabular-nums text-muted">{results.length}</span>
      </div>

      <ul className="flex flex-col gap-px overflow-hidden rounded-[2px] border border-rule bg-rule">
        {results.map((r, i) => (
          <li key={`${r.name}-${i}`} className="flex items-center justify-between gap-3 bg-surface px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink" title={r.name}>
                {r.name}
              </p>
              <span className="font-mono text-[11px] text-muted">{mimeLabel(r.mime)}</span>
            </div>

            <button
              type="button"
              aria-label={`${COPY.download} ${r.name}`}
              onClick={() => downloadBlob(r.blob, r.name)}
              className="flex size-10 shrink-0 items-center justify-center rounded-[2px] text-muted transition-colors duration-[var(--duration-fast)] hover:bg-rule/40 hover:text-accent-text sm:size-8"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M8 2v10m0 0l-4-4m4 4l4-4M2 13h12" />
              </svg>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2.5">
        {results.length > 1 && (
          <Button tone="primary" onClick={onDownloadAll}>
            {COPY.downloadAll}
          </Button>
        )}
        <Button tone="quiet" onClick={onReset}>
          {COPY.startAgain}
        </Button>
      </div>
    </Panel>
  );
}
