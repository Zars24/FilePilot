"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Slider } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { canvasToBlob, denoisePixels, pixelsToCanvas, readPixels } from "@/features/ai/tasks";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function AiImageDenoiserTool({ tool }: { tool: ToolMeta }) {
  const [maxSide, setMaxSide] = useState(256);
  const [strength, setStrength] = useState(100);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const source = await readPixels(file, maxSide);
        const clean = await denoisePixels(source, strength / 100, report);

        const canvas = pixelsToCanvas(clean);
        const blob = await canvasToBlob(canvas, "image/png");
        canvas.width = 0;
        canvas.height = 0;

        const name = file.name.replace(/\.[^.]+$/, "");
        results.push({ name: `${name}-denoised.png`, blob, mime: "image/png" });
        report(100);
      }
      return results;
    },
    [maxSide, strength],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <Slider
            label="Source size"
            value={maxSide}
            min={128}
            max={512}
            step={64}
            suffix=" px"
            onChange={setMaxSide}
          />
          <Slider label="Strength" value={strength} min={20} max={100} step={10} suffix="%" onChange={setStrength} />
          <p className="text-xs leading-relaxed text-muted">
            SwinIR colour denoising (σ=25) takes a fixed 128×128 input, so the image is tiled. One tile costs about 8
            seconds on WASM: 256 px is roughly a minute, 512 px about four. The 52 MB model downloads once, then stays
            cached.
          </p>
        </div>
      }
    />
  );
}
