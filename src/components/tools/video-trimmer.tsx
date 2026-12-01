"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, Select, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { clampRange, formatClock, openMedia } from "@/features/media/media";
import { transcodeVideo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

export function VideoTrimmerTool({ tool }: { tool: ToolMeta }) {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(30);
  const [duration, setDuration] = useState(600);
  const [container, setContainer] = useState("mp4");

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const { input, duration: seconds } = await openMedia(first);
      input.dispose();
      const rounded = Math.max(1, Math.round(seconds));
      setDuration(rounded);
      setStart(0);
      setEnd(rounded);
    } catch {
      // Reported by the run step with a specific message.
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const info = await openMedia(file);
        const range = clampRange(start, end, info.duration);
        info.input.dispose();

        const out = await transcodeVideo(
          file,
          { start: range.start, end: range.end, format: container === "webm" ? "webm" : "mp4" },
          report,
        );
        results.push({ name: `${baseName(file.name)}-trimmed.${out.ext}`, blob: out.blob, mime: out.mime });
        report(100);
      }
      return results;
    },
    [start, end, container],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={VIDEO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.videoBytes}
      process={process}
      canRun={end > start}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          <Slider
            label="Start"
            value={start}
            min={0}
            max={duration}
            step={1}
            suffix={` s · ${formatClock(start)}`}
            onChange={(value) => setStart(Math.min(value, end - 1))}
          />
          <Slider
            label="End"
            value={end}
            min={1}
            max={duration}
            step={1}
            suffix={` s · ${formatClock(end)}`}
            onChange={(value) => setEnd(Math.max(value, start + 1))}
          />
          <p className="font-mono text-xs text-muted">
            {Math.max(0, end - start)} s selected of {formatClock(duration)}
          </p>
          <Setting label="Container" hint="MP4 is the most compatible; WebM is the fallback when H.264 cannot be encoded.">
            <Select
              value={container}
              onChange={setContainer}
              options={[
                { value: "mp4", label: "MP4 (H.264)" },
                { value: "webm", label: "WebM (VP9)" },
              ]}
            />
          </Setting>
        </div>
      }
    />
  );
}
