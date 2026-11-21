"use client";

import { useCallback } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { imagesToPDF } from "@/features/pdf/write";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function ImagesToPDFTool({ tool }: { tool: ToolMeta }) {
  const process = useCallback(
    async (
      files: File[],
      _onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const images = await Promise.all(
        files.map(async (f) => {
          const data = await f.arrayBuffer();
          const type = f.type;
          const format = type === "image/png" ? "png" as const
            : type === "image/jpeg" || type === "image/jpg" ? "jpg" as const
            : "webp" as const;
          return { data, format };
        }),
      );

      const pdf = await imagesToPDF(images);
      const name = files.length === 1
        ? files[0].name.replace(/\.\w+$/, ".pdf")
        : "images.pdf";

      return [{ name, blob: new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" }), mime: "application/pdf" }];
    },
    [],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/png", "image/jpeg", "image/webp"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      sortable={true}
    />
  );
}
