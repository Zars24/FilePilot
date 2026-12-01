"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, Select, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { probeVideo, transcodeVideo } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo", "video/mpeg"];

// Honest limit: a neural upscaler needs one inference pass per frame. Real-ESRGAN
// at 4× costs seconds per frame on WASM, so a 30 s clip at 30 fps would take
// hours and exhaust tab memory. This tool therefore does a high-quality
// resample, not a model-based reconstruction, and says so on the page.
const SCALES = [
  { value: "1.5", label: "1.5×" },
  { value: "2", label: "2×" },
  { value: "3", label: "3×" },
];

const MAX_EDGE = 3840;

export function AiVideoUpscalerTool({ tool }: { tool: ToolMeta }) {
  const [scale, setScale] = useState("2");
  const [info, setInfo] = useState<{ width: number; height: number; duration: number } | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const first = files[0];
    if (!first) return;
    try {
      setInfo(await probeVideo(first));
    } catch {
      setInfo(null);
    }
  }, []);

  const target = info
    ? {
        width: Math.round((info.width * Number(scale)) / 2) * 2,
        height: Math.round((info.height * Number(scale)) / 2) * 2,
      }
    : null;
  const tooBig = target ? Math.max(target.width, target.height) > MAX_EDGE : false;

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const meta = await probeVideo(file);
        const width = Math.round((meta.width * Number(scale)) / 2) * 2;
        const height = Math.round((meta.height * Number(scale)) / 2) * 2;
        if (Math.max(width, height) > MAX_EDGE) {
          throw new Error(
            `The result would be ${width}×${height} px. Anything over ${MAX_EDGE} px on the long edge is not reliable in a browser tab.`,
          );
        }

        const out = await transcodeVideo(file, { width, height, quality: "high", format: "mp4" }, report);
        results.push({ name: `${baseName(file.name)}-${scale}x.${out.ext}`, blob: out.blob, mime: out.mime });
        report(100);
      }
      return results;
    },
    [scale],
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
      canRun={!tooBig}
      settings={
        <div className="flex flex-col gap-4">
          {info && (
            <p className="font-mono text-xs text-muted">
              Source: {info.width}×{info.height} px
              {target && ` → ${target.width}×${target.height} px`}
            </p>
          )}
          <Setting label="Scale">
            <Select value={scale} onChange={setScale} options={SCALES} />
          </Setting>
          <div className="flex flex-col gap-1.5 border-l-2 border-l-rule pl-3">
            <p className="text-xs font-medium text-ink">This is a resample, not a neural upscale.</p>
            <p className="text-xs leading-relaxed text-muted">
              A model-based video upscaler needs one inference pass per frame. Real-ESRGAN takes seconds per frame on
              WASM, so a 30-second 30 fps clip would take hours and exhaust tab memory. Frames are therefore decoded and
              re-encoded at the larger size with the browser&apos;s own high-quality scaler. For true AI reconstruction,
              export frames and run them through the AI Image Upscaler.
            </p>
          </div>
        </div>
      }
    />
  );
}
