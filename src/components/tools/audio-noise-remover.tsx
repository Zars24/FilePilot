"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { decodeAudio, encodeMp3, encodeWav, reduceNoise } from "@/features/media/audio";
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

export function AudioNoiseRemoverTool({ tool }: { tool: ToolMeta }) {
  const [strength, setStrength] = useState(60);
  const [format, setFormat] = useState("mp3");

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        onProgress(file.name, (i / files.length) * 100);
        const pcm = await decodeAudio(file);
        const cleaned = reduceNoise(pcm, strength);
        const blob = format === "wav" ? encodeWav(cleaned) : await encodeMp3(cleaned, 192);
        const ext = format === "wav" ? "wav" : "mp3";
        results.push({ name: `${baseName(file.name)}-clean.${ext}`, blob, mime: blob.type });
        onProgress(file.name, ((i + 1) / files.length) * 100);
      }
      return results;
    },
    [strength, format],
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
          <Slider label="Noise reduction" value={strength} min={0} max={100} suffix="%" onChange={setStrength} />
          <p className="text-xs leading-relaxed text-muted">
            An 80 Hz high-pass plus a smoothed noise gate. Higher values silence more of the quiet passages; past
            about 80% speech can start to feel clipped.
          </p>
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
        </div>
      }
    />
  );
}
