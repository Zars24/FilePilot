"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import {
  Checkbox,
  NumberInput,
  OUTPUT_FORMATS,
  Select,
  Setting,
  Slider,
  baseName,
  extensionFor,
} from "@/components/tools/controls";
import { loadImage } from "@/features/image/canvas";
import { resizeImage, type ImageFormat } from "@/features/image/transform";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function ResizeImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [source, setSource] = useState<{ w: number; h: number } | null>(null);
  const [keepAspect, setKeepAspect] = useState(true);
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);

  const changeWidth = (next: number) => {
    setWidth(next);
    if (keepAspect && source && next > 0) {
      setHeight(Math.max(1, Math.round((source.h / source.w) * next)));
    }
  };

  const onFiles = useCallback(async (files: File[]) => {
    if (!files[0]) return;
    try {
      const img = await loadImage(files[0]);
      setSource({ w: img.width, h: img.height });
      setWidth(img.width);
      setHeight(img.height);
    } catch {
      setSource(null);
    }
  }, []);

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
        const blob = await resizeImage(file, {
          width,
          height,
          keepAspect,
          format: format as ImageFormat,
          quality: quality / 100,
        });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        onProgress(file.name, ((i + 1) / files.length) * 100);
        results.push({
          name: `${baseName(file.name)}-${width}x${height}.${extensionFor(format)}`,
          blob,
          mime: format,
        });
      }
      return results;
    },
    [width, height, keepAspect, format, quality],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      canRun={width > 0 && height > 0}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {source && (
            <p className="font-mono text-xs text-muted">
              {dict.v2.original}: {source.w} × {source.h} px
            </p>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <NumberInput label={dict.v2.width} value={width} min={1} onChange={changeWidth} />
            <NumberInput label={dict.v2.height} value={height} min={1} onChange={setHeight} />
            <div className="pb-2">
              <Checkbox label={dict.v2.keepAspect} checked={keepAspect} onChange={setKeepAspect} />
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