"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Select, Setting, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { formatClock } from "@/features/media/media";
import { probeVideo, transcodeVideo, type VideoInfo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

const PRESETS = [
  { value: "1080", label: "1080p — long edge 1920 px" },
  { value: "720", label: "720p — long edge 1280 px" },
  { value: "480", label: "480p — long edge 854 px" },
  { value: "360", label: "360p — long edge 640 px" },
];

const LONG_EDGE: Record<string, number> = { "1080": 1920, "720": 1280, "480": 854, "360": 640 };

/** Scale down to a long-edge target without ever upscaling, kept even for H.264. */
function fitToLongEdge(width: number, height: number, longEdge: number) {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(2, Math.round((width * scale) / 2) * 2),
    height: Math.max(2, Math.round((height * scale) / 2) * 2),
  };
}

export function VideoCompressorTool({ tool }: { tool: ToolMeta }) {
  const [resolution, setResolution] = useState("720");
  const [quality, setQuality] = useState<"low" | "medium" | "high">("medium");
  const [dropAudio, setDropAudio] = useState(false);
  const [info, setInfo] = useState<VideoInfo | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      setInfo(await probeVideo(first));
    } catch {
      setInfo(null);
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const meta = await probeVideo(file);
        const size = fitToLongEdge(meta.width, meta.height, LONG_EDGE[resolution]);

        const out = await transcodeVideo(
          file,
          { width: size.width, height: size.height, quality, audio: !dropAudio, format: "mp4" },
          report,
        );

        results.push({
          name: `${baseName(file.name)}-compressed.${out.ext}`,
          blob: out.blob,
          mime: out.mime,
        });
        report(100);
      }
      return results;
    },
    [resolution, quality, dropAudio],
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
          {info && (
            <p className="font-mono text-xs text-muted">
              {info.width}×{info.height} px · {formatClock(info.duration)}
            </p>
          )}
          <Setting label="Resolution">
            <Select value={resolution} onChange={setResolution} options={PRESETS} />
          </Setting>
          <Slider
            label="Quality"
            value={quality === "high" ? 90 : quality === "low" ? 40 : 65}
            min={0}
            max={100}
            step={25}
            onChange={(value) => setQuality(value >= 80 ? "high" : value <= 45 ? "low" : "medium")}
          />
          <Checkbox label="Remove audio track" checked={dropAudio} onChange={setDropAudio} />
          <p className="text-xs leading-relaxed text-muted">
            Every frame is re-encoded at the chosen resolution, so a smaller file means a longer wait. Very long
            videos may exceed the tab&apos;s memory.
          </p>
        </div>
      }
    />
  );
}
