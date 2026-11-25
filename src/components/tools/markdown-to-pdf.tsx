"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { markdownToBlocks } from "@/features/doc/markdown";
import { blocksToPdf } from "@/features/doc/pdf-flow";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const FONTS = [
  { value: "times", label: "Times (serif)" },
  { value: "helvetica", label: "Helvetica (sans)" },
];

const SIZES = [
  { value: "10", label: "10 pt" },
  { value: "11", label: "11 pt" },
  { value: "12", label: "12 pt" },
];

export function MarkdownToPdfTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [family, setFamily] = useState("times");
  const [size, setSize] = useState("11");
  const [numbers, setNumbers] = useState(true);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 20);
      const source = await file.text();
      const blocks = markdownToBlocks(source);
      if (blocks.length === 0) throw new Error(translateLabel(dict, "This Markdown file has no content."));
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 60);

      const pdf = await blocksToPdf(blocks, {
        family: family as "times",
        baseSize: Number(size),
        lineSpacing: 1.5,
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
    [family, size, numbers, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["text/markdown", "text/plain", "text/x-markdown"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.textBytes}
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
              "Headings, paragraphs, lists, quotes, fenced code, tables and simple emphasis are supported. HTML inside the Markdown is printed as literal text, and standard PDF fonts mean characters outside Latin-1 become \"?\".",
            )}
          </p>
        </div>
      }
    />
  );
}