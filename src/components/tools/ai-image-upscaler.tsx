"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Slider } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { canvasToBlob, pixelsToCanvas, readPixels, upscalePixels } from "@/features/ai/tasks";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function AiImageUpscalerTool({ tool }: { tool: ToolMeta }) {
  const [maxSide, setMaxSide] = useState(512);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const source = await readPixels(file, maxSide);
        const upscaled = await upscalePixels(source, report);
        const canvas = pixelsToCanvas(upscaled);
        const blob = await canvasToBlob(canvas, "image/png");
        canvas.width = 0;
        canvas.height = 0;

        const name = file.name.replace(/\.[^.]+$/, "");
        results.push({ name: `${name}-4x.png`, blob, mime: "image/png" });
        report(100);
      }
      return results;
    },
    [maxSide],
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
            min={256}
            max={1024}
            step={128}
            suffix=" px"
            onChange={setMaxSide}
          />
          <p className="text-xs leading-relaxed text-muted">
            Real-ESRGAN general x4v3 runs locally in the tab: the 4.6 MB model downloads once, then stays cached.
            Output is 4× the source, so 512 px becomes 2048 px. Expect about 10 s at 512 px and about 40 s at
            1024 px.
          </p>
        </div>
      }
    />
  );
}
