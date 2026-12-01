"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { gifInfo, gifToVideo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function GifToMp4Tool({ tool }: { tool: ToolMeta }) {
  const [size, setSize] = useState<{ width: number; height: number; frames: number } | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const info = await gifInfo(first);
      setSize({ width: info.width, height: info.height, frames: info.frames });
    } catch {
      setSize(null);
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const out = await gifToVideo(file, report);
        results.push({ name: `${baseName(file.name)}.${out.ext}`, blob: out.blob, mime: out.mime });
        report(100);
      }
      return results;
    },
    [],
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
          {size && (
            <p className="font-mono text-xs text-muted">
              {size.width}×{size.height} px · {size.frames} frames
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted">
            Each GIF frame keeps its own delay, so the timing survives the conversion. Output is MP4 (H.264) when the
            browser can encode it, otherwise WebM.
          </p>
        </div>
      }
    />
  );
}
