"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { readDocx } from "@/features/doc/read-docx";
import { readZip } from "@/features/doc/ooxml";
import { blocksToPdf, isWinAnsiSafe } from "@/features/doc/pdf-flow";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const FONTS = [
  { value: "times", label: "Times (serif)" },
  { value: "helvetica", label: "Helvetica (sans)" },
  { value: "courier", label: "Courier (mono)" },
];

const SIZES = [
  { value: "10", label: "10 pt" },
  { value: "11", label: "11 pt" },
  { value: "12", label: "12 pt" },
];

export function WordToPdfTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [family, setFamily] = useState("times");
  const [size, setSize] = useState("12");
  const [numbers, setNumbers] = useState(true);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 15);
      const parts = readZip(await file.arrayBuffer());
      const blocks = readDocx(parts);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 55);

      const text = blocks
        .map((b) => (b.kind === "heading" || b.kind === "paragraph" ? b.text : ""))
        .join("\n");
      if (!isWinAnsiSafe(text)) {
        // Not fatal: characters become "?" but the user must know why.
        console.info("Word to PDF: characters outside WinAnsi were replaced.");
      }

      const pdf = await blocksToPdf(blocks, {
        family: family as "times",
        baseSize: Number(size),
        pageNumbers: numbers,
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
    [family, size, numbers],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/vnd.openxmlformats-officedocument.wordprocessingml.document"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.docBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-5">
            <Setting label="Font">
              <Select value={family} onChange={setFamily} options={FONTS} ariaLabel="Font" />
            </Setting>
            <Setting label="Body size">
              <Select value={size} onChange={setSize} options={SIZES} ariaLabel="Body size" />
            </Setting>
            <div className="flex items-end pb-2">
              <Checkbox label="Page numbers" checked={numbers} onChange={setNumbers} />
            </div>
          </div>
          <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
            {translateLabel(
              dict,
              "Text, headings, lists, tables and images are laid out in a readable flow. Page breaks, text boxes, floating shapes and column layouts are not reproduced - the content is kept, the exact original layout is not. Fonts are PDF standard fonts, so characters outside Latin-1 become \"?\". This is not a Word rendering engine.",
            )}
          </p>
        </div>
      }
    />
  );
}