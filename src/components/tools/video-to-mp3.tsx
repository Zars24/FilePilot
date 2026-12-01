"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { decodeAudio, encodeMp3, encodeWav } from "@/features/media/audio";
import { clampRange, formatClock, openMedia } from "@/features/media/media";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

export function VideoToMp3Tool({ tool }: { tool: ToolMeta }) {
  const [bitrate, setBitrate] = useState(192);
  const [format, setFormat] = useState("mp3");
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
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
      setEnd(rounded);
    } catch {
      setDuration(0);
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        onProgress(file.name, (i / files.length) * 100);

        const info = await openMedia(file);
        const span = clampRange(start, end > 0 ? end : info.duration, info.duration);
        info.input.dispose();

        const pcm = await decodeAudio(file, span);
        const blob = format === "wav" ? encodeWav(pcm) : await encodeMp3(pcm, bitrate);
        const ext = format === "wav" ? "wav" : "mp3";
        results.push({ name: `${baseName(file.name)}.${ext}`, blob, mime: blob.type });
        onProgress(file.name, ((i + 1) / files.length) * 100);
      }
      return results;
    },
    [bitrate, format, start, end],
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
          {duration > 0 && (
            <>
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
            </>
          )}
          <Setting label="Format">
            <Select
              value={format}
              onChange={setFormat}
              options={[
                { value: "mp3", label: "MP3" },
                { value: "wav", label: "WAV (16-bit PCM)" },
              ]}
            />
          </Setting>
          {format === "mp3" && (
            <Slider label="Bitrate" value={bitrate} min={64} max={320} step={32} suffix=" kbps" onChange={setBitrate} />
          )}
          <p className="text-xs leading-relaxed text-muted">
            Up to 5 minutes of audio is decoded at once. The video stream is ignored.
          </p>
        </div>
      }
    />
  );
}
