"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { compressGif, gifInfo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function GifCompressorTool({ tool }: { tool: ToolMeta }) {
  const [width, setWidth] = useState(480);
  const [colors, setColors] = useState(128);
  const [fps, setFps] = useState(12);
  const [source, setSource] = useState<{ width: number; fps: number } | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const info = await gifInfo(first);
      setSource({ width: info.width, fps: info.fps });
      setWidth(Math.min(info.width, 480));
      setFps(Math.min(info.fps, 12));
    } catch {
      setSource(null);
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const blob = await compressGif(file, { width, maxColors: colors, fps }, report);
        results.push({
          name: `${baseName(file.name)}-smaller.gif`,
          blob,
          mime: "image/gif",
        });
        report(100);
      }
      return results;
    },
    [width, colors, fps],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/gif"]}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {source && (
            <p className="font-mono text-xs text-muted">
              Source: {source.width} px · {source.fps} fps
            </p>
          )}
          <Slider label="Width" value={width} min={80} max={960} step={20} suffix=" px" onChange={setWidth} />
          <Slider label="Colours" value={colors} min={8} max={256} step={8} onChange={setColors} />
          <Slider label="Frame rate" value={fps} min={1} max={30} suffix=" fps" onChange={setFps} />
          <p className="text-xs leading-relaxed text-muted">
            Frames are re-quantised at the new palette, so fewer colours means a smaller file and visible banding.
          </p>
        </div>
      }
    />
  );
}
