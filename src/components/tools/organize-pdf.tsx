"use client";

import { useCallback, useEffect, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { organizePDF } from "@/features/pdf/write";
import { getPageCount, renderThumbnail } from "@/features/pdf/render";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function OrganizePDFTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});

  // ponytail: revoke on replace/unmount only; caps blob leak to one selection.
  useEffect(() => {
    return () => Object.values(thumbnails).forEach(URL.revokeObjectURL);
  }, [thumbnails]);

  const loadPages = useCallback(async (buf: ArrayBuffer) => {
    const count = await getPageCount(buf);
    setTotalPages(count);
    setPageOrder(Array.from({ length: count }, (_, i) => i + 1));

    const thumbs: Record<number, string> = {};
    const toLoad = Math.min(count, 10);
    for (let i = 1; i <= toLoad; i++) {
      try {
        const blob = await renderThumbnail(buf, i);
        thumbs[i] = URL.createObjectURL(blob);
      } catch {
        // skip
      }
    }
    setThumbnails(thumbs);
  }, []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const buf = await files[0].arrayBuffer();
      await loadPages(buf);
    },
    [loadPages],
  );

  const movePage = useCallback((fromIndex: number, toIndex: number) => {
    setPageOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const removePage = useCallback((index: number) => {
    setPageOrder((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const process = useCallback(
    async (
      files: File[],
      _onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const buf = await files[0].arrayBuffer();
      const result = await organizePDF(buf, pageOrder.length > 0 ? pageOrder : [1]);
      return [
        {
          name: `organized-${files[0].name}`,
          blob: new Blob([result.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [pageOrder],
  );

  const canRun = pageOrder.length > 0;

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      canRun={canRun}
      onFiles={handleFiles}
      settings={
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">{dict.tool.pages}: {pageOrder.length} / {totalPages}</p>
          {pageOrder.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pageOrder.map((pageNum, i) => (
                <div key={pageNum} className="flex flex-col items-center gap-1 rounded-xs border border-rule bg-surface p-2">
                  {thumbnails[pageNum] && (
                    // eslint-disable-next-line @next/next/no-img-element -- blob: object URL, next/image cannot optimize it
                    <img src={thumbnails[pageNum]} alt={`Page ${pageNum}`} className="h-16 w-auto rounded-xs object-contain" />
                  )}
                  <span className="font-mono text-xs text-muted">{pageNum}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => movePage(i, i - 1)}
                      className="rounded-xs p-0.5 text-muted hover:text-ink disabled:opacity-30"
                      aria-label={translateLabel(dict, "Move left")}
                    >
                      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
                    </button>
                    <button
                      type="button"
                      disabled={i === pageOrder.length - 1}
                      onClick={() => movePage(i, i + 1)}
                      className="rounded-xs p-0.5 text-muted hover:text-ink disabled:opacity-30"
                      aria-label={translateLabel(dict, "Move right")}
                    >
                      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(i)}
                      className="rounded-xs p-0.5 text-muted hover:text-danger-text"
                      aria-label={translateLabel(dict, "Remove page")}
                    >
                      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      }
    />
  );
}
