"use client";

import { useCallback } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { pdfToBlocks } from "@/features/doc/pdf-to-word";
import { buildDocx, docxBlob } from "@/features/doc/write-docx";
import { baseName } from "@/components/tools/controls";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function PdfToWordTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      const { blocks, characters } = await pdfToBlocks(await file.arrayBuffer(), (pct) =>
        onProgress(file.name, pct * 0.8),
      );
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (characters === 0) {
        throw new Error(
          translateLabel(
            dict,
            "No selectable text found. This PDF is probably a scan, and FilePilot does not run OCR.",
          ),
        );
      }
      onProgress(file.name, 90);

      const parts = buildDocx(blocks, baseName(file.name));
      const blob = docxBlob(parts);
      onProgress(file.name, 100);
      return [
        {
          name: `${baseName(file.name)}.docx`,
          blob,
          mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
      ];
    },
    [dict],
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
        <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
          {translateLabel(
            dict,
            "The selectable text layer becomes an editable DOCX with one paragraph block per text paragraph and a page break between PDF pages. Layout, columns, fonts, images and tables are not reconstructed. Scanned PDFs have no text layer and are rejected instead of producing an empty document.",
          )}
        </p>
      }
    />
  );
}