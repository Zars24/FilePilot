"use client";

import { useCallback, useEffect, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import {
  ColorInput,
  NumberInput,
  OUTPUT_FORMATS,
  Select,
  Setting,
  Slider,
  extensionFor,
} from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { createCollage, type ImageFormat } from "@/features/image/transform";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function CollageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [columns, setColumns] = useState(3);
  const [cellSize, setCellSize] = useState(400);
  const [gap, setGap] = useState(8);
  const [background, setBackground] = useState("#f3f0e9");
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);
  const [thumbs, setThumbs] = useState<string[]>([]);

  useEffect(() => {
    return () => thumbs.forEach(URL.revokeObjectURL);
  }, [thumbs]);

  const onFiles = useCallback((files: File[]) => {
    setThumbs((prev) => {
      prev.forEach(URL.revokeObjectURL);
      return files.map((f) => URL.createObjectURL(f));
    });
  }, []);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      onProgress(dict.v2.collageProgress, 20);
      const blob = await createCollage(files, {
        columns,
        gap,
        background,
        cellSize,
        format: format as ImageFormat,
        quality: quality / 100,
      });
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(dict.v2.collageProgress, 100);
      return [
        {
          name: `collage-${files.length}-images.${extensionFor(format)}`,
          blob,
          mime: format,
        },
      ];
    },
    [columns, gap, background, cellSize, format, quality, dict.v2.collageProgress],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={true}
      maxFiles={36}
      maxBytes={LIMITS.imageBytes}
      process={process}
      sortable={true}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {thumbs.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={dict.v2.collagePreview}>
              {thumbs.map((src, i) => (
                <li key={`${src}-${i}`} className="size-16 overflow-hidden rounded-[2px] border border-rule bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element -- blob: object URL */}
                  <img src={src} alt="" className="size-full object-cover" />
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-4">
            <NumberInput label={dict.v2.columns} value={columns} min={1} max={8} onChange={setColumns} />
            <NumberInput label={dict.v2.cellSize} value={cellSize} min={100} max={1600} onChange={setCellSize} />
            <NumberInput label={dict.v2.gap} value={gap} min={0} max={100} onChange={setGap} />
            <ColorInput label={dict.v2.background} value={background} onChange={setBackground} />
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