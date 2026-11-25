"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { getPageCount, renderPageToBlob } from "@/features/pdf/render";
import { createZip } from "@/features/archive/zip";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function PDFToImagesTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [quality, setQuality] = useState(92);
  const [scale, setScale] = useState(1.5);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      const buf = await file.arrayBuffer();
      const totalPages = await getPageCount(buf);
      const base = file.name.replace(/\.pdf$/i, "");
      const ext = format === "image/png" ? "png" : "jpg";

      const blobs: ToolResult[] = [];

      for (let i = 1; i <= totalPages; i++) {
        onProgress(file.name, (i / totalPages) * 100);
        const blob = await renderPageToBlob(buf, {
          pageNum: i,
          scale,
          format,
          quality: quality / 100,
        });
        const padded = String(i).padStart(String(totalPages).length, "0");
        blobs.push({
          name: `${base}_page_${padded}.${ext}`,
          blob,
          mime: format,
        });
      }

      // If more than 1 page, wrap in ZIP
      if (totalPages > 1) {
        const zipData = await Promise.all(
          blobs.map(async (b) => ({
            name: b.name,
            data: new Uint8Array(await b.blob.arrayBuffer()),
          })),
        );
        const zipBlob = await createZip(zipData);
        return [{ name: `${base}.zip`, blob: zipBlob, mime: "application/zip" }];
      }

      return blobs;
    },
    [format, quality, scale],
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
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{dict.tool.format}</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as "image/png" | "image/jpeg")}
                className="min-h-11 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink sm:min-h-9"
              >
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
              </select>
            </label>
            {format === "image/jpeg" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">{dict.tool.quality}</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-32"
                />
                <span className="text-xs text-muted">{quality}%</span>
              </label>
            )}
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{translateLabel(dict, "Scale")}</span>
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="min-h-11 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink sm:min-h-9"
              >
                <option value={0.5}>0.5× (72 DPI)</option>
                <option value={1}>1× (144 DPI)</option>
                <option value={1.5}>1.5× (216 DPI)</option>
                <option value={2}>2× (288 DPI)</option>
                <option value={3}>3× (432 DPI)</option>
              </select>
            </label>
          </div>
        </div>
      }
    />
  );
}
