"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { transcodeVideo, probeVideo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

const RATES = [
  { value: "15", label: "15 fps" },
  { value: "24", label: "24 fps" },
  { value: "25", label: "25 fps" },
  { value: "30", label: "30 fps" },
  { value: "50", label: "50 fps" },
  { value: "60", label: "60 fps" },
];

export function VideoFpsConverterTool({ tool }: { tool: ToolMeta }) {
  const [fps, setFps] = useState("30");
  const [source, setSource] = useState<number | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const info = await probeVideo(first);
      setSource(info.fps);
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

        const out = await transcodeVideo(file, { frameRate: Number(fps), format: "mp4" }, report);
        results.push({
          name: `${baseName(file.name)}-${fps}fps.${out.ext}`,
          blob: out.blob,
          mime: out.mime,
        });
        report(100);
      }
      return results;
    },
    [fps],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={VIDEO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.videoBytes}
      process={process}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {source !== null && <p className="font-mono text-xs text-muted">Source: {source} fps</p>}
          <Setting label="Frame rate">
            <Select value={fps} onChange={setFps} options={RATES} />
          </Setting>
          <p className="text-xs leading-relaxed text-muted">
            Every frame is re-encoded. Dropping the rate makes the file smaller; raising it cannot add detail that was
            never recorded.
          </p>
        </div>
      }
    />
  );
}
