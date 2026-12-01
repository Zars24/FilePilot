"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, Select, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { decodeAudio, encodeMp3, encodeWav } from "@/features/media/audio";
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

export function AudioConverterTool({ tool }: { tool: ToolMeta }) {
  const [format, setFormat] = useState("mp3");
  const [bitrate, setBitrate] = useState(192);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        onProgress(file.name, (i / files.length) * 100);
        const pcm = await decodeAudio(file);
        const blob = format === "wav" ? encodeWav(pcm) : await encodeMp3(pcm, bitrate);
        const ext = format === "wav" ? "wav" : "mp3";
        results.push({ name: `${baseName(file.name)}.${ext}`, blob, mime: blob.type });
        onProgress(file.name, ((i + 1) / files.length) * 100);
      }
      return results;
    },
    [format, bitrate],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={AUDIO_TYPES}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.audioBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <Setting label="Output format">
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
            Clips up to 5 minutes are decoded in full. Trim longer files first.
          </p>
        </div>
      }
    />
  );
}
