"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { splitPDF } from "@/features/pdf/write";
import { getPageCount } from "@/features/pdf/render";
import { parsePageRanges } from "@/features/pdf/lib/ranges";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { Field } from "@/components/ui/primitives";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function SplitPDFTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [rangeInput, setRangeInput] = useState("");
  const [totalPages, setTotalPages] = useState<number | null>(null);

  const process = useCallback(
    async (
      files: File[],
      _onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      const buf = await file.arrayBuffer();
      const pages = await getPageCount(buf);
      setTotalPages(pages);

      const ranges = rangeInput.trim()
        ? parsePageRanges(rangeInput, pages)
        : [{ start: 1, end: pages }];

      if (ranges.length === 0) {
        throw new Error(translateLabel(dict, "No valid page ranges specified."));
      }

      const results = await splitPDF(buf, ranges);
      const name = file.name.replace(/\.pdf$/i, "");

      return results.map((data, i) => ({
        name: `${name}_part_${String(i + 1).padStart(2, "0")}.pdf`,
        blob: new Blob([data.buffer as ArrayBuffer], { type: "application/pdf" }),
        mime: "application/pdf",
      }));
    },
    [rangeInput, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{dict.tool.pageRange}</span>
            <Field
              type="text"
              placeholder={dict.tool.pageRangePlaceholder}
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
            />
          </label>
          {totalPages !== null && (
            <p className="text-xs text-muted">{dict.tool.pages}: {totalPages}</p>
          )}
        </div>
      }
    />
  );
}
