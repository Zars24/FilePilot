"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { readZip } from "@/features/doc/ooxml";
import { xlsxToBlocks } from "@/features/doc/sheet";
import { blocksToPdf } from "@/features/doc/pdf-flow";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const SIZES = [
  { value: "8", label: "8 pt" },
  { value: "9", label: "9 pt" },
  { value: "10", label: "10 pt" },
  { value: "11", label: "11 pt" },
];

const ORIENTATION = [
  { value: "auto", label: "Auto (landscape for wide sheets)" },
  { value: "portrait", label: "Portrait" },
  { value: "landscape", label: "Landscape" },
];

export function ExcelToPdfTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [size, setSize] = useState("9");
  const [orientation, setOrientation] = useState("auto");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 20);
      const parts = readZip(await file.arrayBuffer());
      const blocks = xlsxToBlocks(parts);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 60);

      const widest = Math.max(
        0,
        ...blocks
          .filter((b): b is Extract<typeof b, { kind: "table" }> => b.kind === "table")
          .map((b) => Math.max(0, ...b.rows.map((r) => r.length))),
      );
      const landscape = orientation === "landscape" || (orientation === "auto" && widest > 5);

      const pdf = await blocksToPdf(blocks, {
        family: "helvetica",
        baseSize: Number(size),
        lineSpacing: 1.1,
        margin: 36,
        landscape,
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
    [size, orientation],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.docBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-5">
            <Setting label="Font size">
              <Select value={size} onChange={setSize} options={SIZES} ariaLabel="Font size" />
            </Setting>
            <Setting label="Orientation">
              <Select value={orientation} onChange={setOrientation} options={ORIENTATION} ariaLabel="Orientation" />
            </Setting>
          </div>
          <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
            {translateLabel(
              dict,
              "Cell values are printed as a bordered table, one block per sheet. Formulas become their calculated value only when the file already stores one; charts, images, colours and merged cells are not reproduced. Only the first 26 columns of very wide sheets are trusted to fit.",
            )}
          </p>
        </div>
      }
    />
  );
}