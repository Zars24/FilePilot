"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { LIMITS } from "@/lib/files/validate";
import { compressImage } from "@/features/image/canvas";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function CompressImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState(0);
  const [maxHeight, setMaxHeight] = useState(0);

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

        const opts: { maxWidth?: number; maxHeight?: number } = {};
        if (maxWidth > 0) opts.maxWidth = maxWidth;
        if (maxHeight > 0) opts.maxHeight = maxHeight;

        const blob = await compressImage(f, quality / 100, opts);
        onProgress(f.name, ((i + 1) / files.length) * 100);

        // Keep original extension
        const dot = f.name.lastIndexOf(".");
        const base = dot > 0 ? f.name.slice(0, dot) : f.name;
        // Change .png to .jpg if compressing to jpeg
        const newExt = f.type === "image/png" ? ".png" : ".jpg";
        const name = `${base}-compressed${newExt}`;

        results.push({ name, blob, mime: blob.type });
      }

      return results;
    },
    [quality, maxWidth, maxHeight],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{dict.tool.quality}</span>
            <input
              type="range"
              min={1}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full max-w-48"
            />
            <span className="text-xs text-muted">{quality}%</span>
          </label>

          <div className="flex flex-wrap gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{dict.tool.maxWidth}</span>
              <input
                type="number"
                min={0}
                value={maxWidth || ""}
                onChange={(e) => setMaxWidth(Number(e.target.value) || 0)}
                placeholder="0 = no limit"
                className="w-24 rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{dict.tool.maxHeight}</span>
              <input
                type="number"
                min={0}
                value={maxHeight || ""}
                onChange={(e) => setMaxHeight(Number(e.target.value) || 0)}
                placeholder="0 = no limit"
                className="w-24 rounded-[2px] border border-rule bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
          </div>
        </div>
      }
    />
  );
}
