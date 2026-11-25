"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { extractPDFText } from "@/features/pdf/extract";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const LAYOUTS = [
  { value: "single", label: "One .txt file" },
  { value: "pages", label: "One .txt per page" },
];

export function ExtractTextTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [layout, setLayout] = useState("single");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      const pages = await extractPDFText(await file.arrayBuffer(), (pct) =>
        onProgress(file.name, pct * 0.95),
      );
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      const base = file.name.replace(/\.pdf$/i, "");
      const textMime = "text/plain;charset=utf-8";
      onProgress(file.name, 100);

      if (layout === "pages") {
        const only = pages.filter((p) => p.text.length > 0);
        if (only.length === 0) throw new Error(translateLabel(dict, "No selectable text found in this PDF."));
        return only.map((p) => ({
          name: `${base}-page-${String(p.pageNumber).padStart(3, "0")}.txt`,
          blob: new Blob([p.text], { type: textMime }),
          mime: "text/plain",
        }));
      }

      const full = pages
        .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
        .join("\n\n");
      if (full.replace(/--- Page \d+ ---/g, "").trim().length === 0) {
        throw new Error(
          translateLabel(
            dict,
            "No selectable text found. This PDF is probably a scan; use OCR before extracting.",
          ),
        );
      }
      return [
        { name: `${base}.txt`, blob: new Blob([full], { type: textMime }), mime: "text/plain" },
      ];
    },
    [layout, dict],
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
        <Setting label={dict.tool.output} hint={dict.v2.textHint}>
          <Select value={layout} onChange={setLayout} options={LAYOUTS} ariaLabel={dict.tool.output} />
        </Setting>
      }
    />
  );
}