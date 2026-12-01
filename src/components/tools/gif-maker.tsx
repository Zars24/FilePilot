"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, Slider, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { imagesToGif } from "@/features/media/video";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function GifMakerTool({ tool }: { tool: ToolMeta }) {
  const [width, setWidth] = useState(480);
  const [delay, setDelay] = useState(200);
  const [colors, setColors] = useState(256);
  const [square, setSquare] = useState(false);

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const name = files.length === 1 ? baseName(files[0].name) : "animation";
      const blob = await imagesToGif(files, { width, delay, maxColors: colors, square }, (pct) =>
        onProgress(name, pct),
      );
      return [{ name: `${name}.gif`, blob, mime: "image/gif" }];
    },
    [width, delay, colors, square],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      sortable
      settings={
        <div className="flex flex-col gap-4">
          <Slider label="Width" value={width} min={120} max={960} step={40} suffix=" px" onChange={setWidth} />
          <Slider
            label="Frame delay"
            value={delay}
            min={50}
            max={2000}
            step={50}
            suffix={` ms (${(1000 / delay).toFixed(1)} fps)`}
            onChange={setDelay}
          />
          <Slider label="Colours" value={colors} min={32} max={256} step={32} onChange={setColors} />
          <Checkbox label="Square frame" checked={square} onChange={setSquare} />
          <p className="text-xs leading-relaxed text-muted">
            Files are shown in the order listed; drag to reorder. Transparent areas are filled white.
          </p>
        </div>
      }
    />
  );
}
