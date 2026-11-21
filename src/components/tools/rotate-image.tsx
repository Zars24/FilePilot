"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import {
  Checkbox,
  OUTPUT_FORMATS,
  Select,
  Setting,
  Slider,
  baseName,
  extensionFor,
} from "@/components/tools/controls";
import { Button } from "@/components/ui/primitives";
import { rotateFlipImage, type ImageFormat } from "@/features/image/transform";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const ANGLES = [
  { value: "0", label: "0°" },
  { value: "90", label: "90° clockwise" },
  { value: "180", label: "180°" },
  { value: "270", label: "270° clockwise" },
];

export function RotateImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [degrees, setDegrees] = useState(90);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(file.name, ((i + 0.3) / files.length) * 100);
        const blob = await rotateFlipImage(file, {
          degrees: degrees as 0 | 90 | 180 | 270,
          flipX,
          flipY,
          format: format as ImageFormat,
          quality: quality / 100,
        });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        onProgress(file.name, ((i + 1) / files.length) * 100);
        results.push({
          name: `${baseName(file.name)}-rotated.${extensionFor(format)}`,
          blob,
          mime: format,
        });
      }
      return results;
    },
    [degrees, flipX, flipY, format, quality],
  );

  const rotate = (delta: number) =>
    setDegrees((prev) => (((prev + delta) % 360) + 360) % 360);

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button tone="secondary" onClick={() => rotate(-90)}>
              ↺ 90°
            </Button>
            <Button tone="secondary" onClick={() => rotate(90)}>
              ↻ 90°
            </Button>
            <Button tone="secondary" onClick={() => rotate(180)}>
              180°
            </Button>
            <Button tone="quiet" onClick={() => setDegrees(0)}>
              {dict.v2.reset}
            </Button>
            <span className="font-mono text-xs text-muted">{degrees}°</span>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <Setting label={dict.tool.rotate}>
              <Select
                value={String(degrees)}
                onChange={(v) => setDegrees(Number(v))}
                options={ANGLES}
                ariaLabel={dict.tool.rotate}
              />
            </Setting>
            <div className="flex flex-col gap-2 pb-1">
              <Checkbox label={dict.v2.flipHorizontal} checked={flipX} onChange={setFlipX} />
              <Checkbox label={dict.v2.flipVertical} checked={flipY} onChange={setFlipY} />
            </div>
            <Setting label={dict.tool.format}>
              <Select value={format} onChange={setFormat} options={[...OUTPUT_FORMATS]} ariaLabel={dict.tool.format} />
            </Setting>
            {format !== "image/png" && (
              <Slider label={dict.tool.quality} value={quality} min={10} max={100} suffix="%" onChange={setQuality} />
            )}
          </div>
        </div>
      }
    />
  );
}