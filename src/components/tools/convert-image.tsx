"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { convertImage } from "@/features/image/canvas";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const FORMAT_OPTIONS = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPG" },
  { value: "image/webp", label: "WebP" },
] as const;

export function ConvertImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [targetFormat, setTargetFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [quality, setQuality] = useState(92);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      _signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        onProgress(f.name, ((i + 0.5) / files.length) * 100);

        const blob = await convertImage(f, targetFormat, quality / 100);
        onProgress(f.name, ((i + 1) / files.length) * 100);

        const base = f.name.replace(/\.\w+$/, "");
        const ext = targetFormat === "image/jpeg" ? "jpg"
          : targetFormat === "image/png" ? "png"
          : "webp";
        const name = `${base}.${ext}`;

        results.push({ name, blob, mime: targetFormat });
      }

      return results;
    },
    [targetFormat, quality],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp", "image/gif"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{dict.tool.format}</span>
              <select
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value as typeof targetFormat)}
                className="min-h-11 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink sm:min-h-9"
              >
                {FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{dict.tool.quality}</span>
              <input
                type="range"
                min={1}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-32"
              />
              <span className="text-xs text-muted">{quality}%</span>
            </label>
          </div>
        </div>
      }
    />
  );
}
