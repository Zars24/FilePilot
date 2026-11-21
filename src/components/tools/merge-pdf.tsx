"use client";

import { useCallback } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { mergePDFs } from "@/features/pdf/write";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function MergePDFTool({ tool }: { tool: ToolMeta }) {
  const process = useCallback(
    async (
      files: File[],
      _onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const buffers = await Promise.all(files.map((f) => f.arrayBuffer()));
      const merged = await mergePDFs(buffers);
      const name = `merged-${files.map((f) => f.name.replace(/\.pdf$/i, "")).join("-")}.pdf`;
      return [{ name, blob: new Blob([merged.buffer as ArrayBuffer], { type: "application/pdf" }), mime: "application/pdf" }];
    },
    [],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      sortable={true}
    />
  );
}
