"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { clampRange, formatClock, openMedia } from "@/features/media/media";
import { MAX_GIF_FRAMES, videoToGif } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

export function VideoToGifTool({ tool }: { tool: ToolMeta }) {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(5);
  const [fps, setFps] = useState(12);
  const [width, setWidth] = useState(480);
  const [colors, setColors] = useState(256);
  const [duration, setDuration] = useState(0);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const { input, duration: seconds } = await openMedia(first);
      input.dispose();
      const rounded = Math.max(1, Math.round(seconds));
      setDuration(rounded);
      setStart(0);
      setEnd(Math.min(5, rounded));
    } catch {
      setDuration(0);
    }
  }, []);

  const frames = Math.max(0, Math.min(MAX_GIF_FRAMES, Math.floor(Math.max(0, end - start) * fps)));

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const info = await openMedia(file);
        const range = clampRange(start, end, info.duration);
        info.input.dispose();

        const blob = await videoToGif(
          file,
          { start: range.start, end: range.end, fps, width, maxColors: colors },
          report,
        );
        results.push({ name: `${baseName(file.name)}.gif`, blob, mime: "image/gif" });
        report(100);
      }
      return results;
    },
    [start, end, fps, width, colors],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={VIDEO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.videoBytes}
      process={process}
      canRun={end > start && frames > 0}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          <Slider
            label="Start"
            value={start}
            min={0}
            max={Math.max(1, duration)}
            step={1}
            suffix={` s · ${formatClock(start)}`}
            onChange={(value) => setStart(Math.min(value, end - 1))}
          />
          <Slider
            label="End"
            value={end}
            min={1}
            max={Math.max(1, duration)}
            step={1}
            suffix={` s · ${formatClock(end)}`}
            onChange={(value) => setEnd(Math.max(value, start + 1))}
          />
          <Slider label="Frame rate" value={fps} min={5} max={24} suffix=" fps" onChange={setFps} />
          <Slider label="Width" value={width} min={160} max={800} step={40} suffix=" px" onChange={setWidth} />
          <Slider label="Colours" value={colors} min={32} max={256} step={32} onChange={setColors} />
          <p className="font-mono text-xs text-muted">
            {frames} frames · max {MAX_GIF_FRAMES}
          </p>
        </div>
      }
    />
  );
}
