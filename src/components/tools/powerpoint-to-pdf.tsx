"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { readZip } from "@/features/doc/ooxml";
import { readPptx } from "@/features/doc/read-pptx";
import { blocksToPdf } from "@/features/doc/pdf-flow";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function PowerPointToPdfTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [slideSize, setSlideSize] = useState(false);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 20);
      const parts = readZip(await file.arrayBuffer());
      const blocks = readPptx(parts);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (!blocks.some((b) => b.kind === "heading" || b.kind === "paragraph")) {
        throw new Error(translateLabel(dict, "No text found in this presentation. Slides are probably images."));
      }
      onProgress(file.name, 60);

      const pdf = await blocksToPdf(blocks, {
        family: "helvetica",
        baseSize: 14,
        lineSpacing: 1.3,
        margin: 48,
        landscape: slideSize,
        pageNumbers: true,
        title: baseName(file.name),
      });
      onProgress(file.name, 100);
      return [
        {
          name: `${baseName(file.name)}.pdf`,
          blob: new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [slideSize, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/vnd.openxmlformats-officedocument.presentationml.presentation"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.docBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <Setting label="Page size">
            <Checkbox label="Landscape (16:9 feel)" checked={slideSize} onChange={setSlideSize} />
          </Setting>
          <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
            {translateLabel(
              dict,
              "Each slide becomes one page: the first text frame as the title, the rest as body text, then the pictures. Slide design, backgrounds, animations, charts, SmartArt and speaker notes are not exported - this produces a readable outline of the deck, not a pixel copy.",
            )}
          </p>
        </div>
      }
    />
  );
}