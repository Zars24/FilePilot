"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { extractPDFImages } from "@/features/pdf/extract";
import { createZip } from "@/features/archive/zip";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const FORMATS = [
  { value: "png", label: "PNG" },
  { value: "zip", label: "ZIP (one file)" },
];

export function ExtractImagesTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [packaging, setPackaging] = useState("zip");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 5);
      const images = await extractPDFImages(await file.arrayBuffer(), (pct) =>
        onProgress(file.name, 5 + pct * 0.85),
      );
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (images.length === 0) throw new Error(translateLabel(dict, "No embedded images found in this PDF."));

      const base = file.name.replace(/\.pdf$/i, "");
      onProgress(file.name, 95);

      if (packaging === "zip") {
        const entries = await Promise.all(
          images.map(async (img) => ({
            name: img.name,
            data: new Uint8Array(await img.blob.arrayBuffer()),
          })),
        );
        const zip = await createZip(entries);
        onProgress(file.name, 100);
        return [{ name: `${base}-images.zip`, blob: zip, mime: "application/zip" }];
      }

      onProgress(file.name, 100);
      return images.map((img) => ({ name: `${base}-${img.name}`, blob: img.blob, mime: "image/png" }));
    },
    [packaging, dict],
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
        <Setting label={dict.tool.output}>
          <Select value={packaging} onChange={setPackaging} options={FORMATS} ariaLabel={dict.tool.output} />
        </Setting>
      }
    />
  );
}