"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Setting } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { readZip } from "@/features/doc/ooxml";
import { readDocx } from "@/features/doc/read-docx";
import { blocksToPdf } from "@/features/doc/pdf-flow";
import { extractPDFText } from "@/features/pdf/extract";
import { mergePDFs } from "@/features/pdf/write";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { DocBlock } from "@/features/doc/model";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function DocumentMergerTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [title, setTitle] = useState("");
  const [pageBreak, setPageBreak] = useState(true);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const buffers = await Promise.all(files.map((f) => f.arrayBuffer()));
      const name = title.trim() || `merged-${files.length}-documents`;
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      // Fast path: every input is a PDF, so pages can be copied losslessly.
      if (files.every((f) => f.type === "application/pdf")) {
        files.forEach((f, i) => onProgress(f.name, ((i + 0.6) / files.length) * 100));
        const merged = await mergePDFs(buffers);
        return [
          {
            name: `${name}.pdf`,
            blob: new Blob([merged.buffer as ArrayBuffer], { type: "application/pdf" }),
            mime: "application/pdf",
          },
        ];
      }

      // Mixed input: everything is flattened into a DOCX through the shared
      // block model. PDF pages contribute their text layer only.
      const blocks: DocBlock[] = [];
      for (const [index, file] of files.entries()) {
        onProgress(file.name, (index / files.length) * 80);
        if (index > 0 && pageBreak) blocks.push({ kind: "pagebreak" });
        if (index > 0) {
          const text = `${file.name}`;
          blocks.push({ kind: "heading", level: 2, text, runs: [{ text }] });
        }
        if (file.type === DOCX) {
          blocks.push(...readDocx(readZip(buffers[index])));
        } else if (file.type === "application/pdf") {
          const pages = await extractPDFText(buffers[index]);
          const text = pages
            .map((p) => p.text.trim())
            .filter(Boolean)
            .join("\n\n");
          if (!text) throw new Error(translateLabel(dict, "{file} has no selectable text, so it cannot be merged.").replace("{file}", file.name));
          for (const chunk of text.split(/\n{2,}/)) {
            blocks.push({ kind: "paragraph", text: chunk, runs: [{ text: chunk }] });
          }
        }
      }
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(files[0].name, 90);

      const pdf = await blocksToPdf(blocks, {
        family: "times",
        baseSize: 12,
        lineSpacing: 1.4,
        pageNumbers: true,
        title: name,
      });
      onProgress(files[0].name, 100);
      return [
        {
          name: `${name}.pdf`,
          blob: new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [title, pageBreak, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf", DOCX]}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.docBytes}
      process={process}
      sortable
      settings={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-5">
            <Setting label="Output name" hint="Saved as .pdf">
              <Field
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="merged-documents"
                className="max-w-72"
              />
            </Setting>
            <div className="flex items-end pb-2">
              <Checkbox label="New page per document" checked={pageBreak} onChange={setPageBreak} />
            </div>
          </div>
          <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
            {translateLabel(
              dict,
              "All-PDF input is merged losslessly with pages copied as they are. Once a DOCX is in the mix the result is a new PDF rebuilt from text, tables and inline images: Word layout, text boxes, floating shapes, colours and PDF graphics are not carried over. PDF input contributes its selectable text only - a scanned PDF is rejected. Files keep the order shown above.",
            )}
          </p>
        </div>
      }
    />
  );
}