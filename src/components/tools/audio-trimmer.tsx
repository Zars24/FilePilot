"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, Select, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { decodeAudio, encodeMp3, encodeWav, MAX_AUDIO_SECONDS } from "@/features/media/audio";
import { formatClock, openMedia } from "@/features/media/media";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/flac",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/aac",
  "audio/webm",
];

const FORMATS = [
  { value: "mp3", label: "MP3" },
  { value: "wav", label: "WAV (16-bit PCM)" },
];

export function AudioTrimmerTool({ tool }: { tool: ToolMeta }) {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(30);
  const [duration, setDuration] = useState(600);
  const [format, setFormat] = useState("mp3");

  // Reading the real duration keeps the sliders honest instead of guessing 10 min.
  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      const { input, duration: seconds } = await openMedia(first);
      input.dispose();
      const rounded = Math.max(1, Math.round(seconds));
      setDuration(rounded);
      setStart(0);
      setEnd(Math.min(rounded, Math.max(1, Math.round(seconds))));
    } catch {
      // An unreadable file fails later with a clear message; keep the defaults.
    }
  }, []);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        onProgress(file.name, (i / files.length) * 100);
        if (!(end > start)) throw new Error("The end time must be greater than the start time.");
        if (end - start > MAX_AUDIO_SECONDS) {
          throw new Error(
            `A trim longer than ${MAX_AUDIO_SECONDS / 60} minutes is decoded in full and will not fit in memory.`,
          );
        }
        const pcm = await decodeAudio(file, { start, end });
        const blob = format === "wav" ? encodeWav(pcm) : await encodeMp3(pcm, 192);
        const ext = format === "wav" ? "wav" : "mp3";
        results.push({ name: `${baseName(file.name)}-trimmed.${ext}`, blob, mime: blob.type });
        onProgress(file.name, ((i + 1) / files.length) * 100);
      }
      return results;
    },
    [start, end, format],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={AUDIO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.audioBytes}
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
          <Setting label="Output format">
            <Select value={format} onChange={setFormat} options={FORMATS} />
          </Setting>
        </div>
      }
    />
  );
}
