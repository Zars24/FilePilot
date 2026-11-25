"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import {
  NumberInput,
  OUTPUT_FORMATS,
  Select,
  Setting,
  Slider,
  baseName,
  extensionFor,
} from "@/components/tools/controls";
import { Button } from "@/components/ui/primitives";
import { cropImage, type ImageFormat } from "@/features/image/transform";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

type Rect = { x: number; y: number; width: number; height: number };

export function CropImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, width: 0, height: 0 });
  const [format, setFormat] = useState("image/png");
  const [quality, setQuality] = useState(92);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Release the object URL when the selection changes or the tool unmounts.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const onFiles = useCallback(async (files: File[]) => {
    const next = files[0];
    if (!next) return;
    setFile(next);
    const url = URL.createObjectURL(next);
    setPreview(url);
    const img = new Image();
    img.onload = () => {
      setNatural({ w: img.naturalWidth, h: img.naturalHeight });
      setRect({ x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;
  }, []);

  const toNatural = (clientX: number, clientY: number) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(natural.w, ((clientX - box.left) / box.width) * natural.w)),
      y: Math.max(0, Math.min(natural.h, ((clientY - box.top) / box.height) * natural.h)),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toNatural(e.clientX, e.clientY);
    setDrag(p);
    setRect({ x: p.x, y: p.y, width: 0, height: 0 });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = toNatural(e.clientX, e.clientY);
    setRect({
      x: Math.min(drag.x, p.x),
      y: Math.min(drag.y, p.y),
      width: Math.abs(p.x - drag.x),
      height: Math.abs(p.y - drag.y),
    });
  };

  const onPointerUp = () => setDrag(null);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (name: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const target = files[0];
      if (rect.width < 1 || rect.height < 1) throw new Error(translateLabel(dict, "Drag on the preview to select a crop area."));
      onProgress(target.name, 30);
      const blob = await cropImage(target, rect, format as ImageFormat, quality / 100);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(target.name, 100);
      return [
        {
          name: `${baseName(target.name)}-cropped.${extensionFor(format)}`,
          blob,
          mime: format,
        },
      ];
    },
    [rect, format, quality, dict],
  );

  const resetSelection = () => setRect({ x: 0, y: 0, width: natural.w, height: natural.h });

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.imageBytes}
      process={process}
      canRun={Boolean(file) && rect.width >= 1 && rect.height >= 1}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {preview && natural.w > 0 && (
            <div
              ref={boxRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="relative w-full max-w-xl cursor-crosshair touch-none select-none overflow-hidden rounded-xs border border-rule bg-canvas"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- blob: object URL, next/image cannot optimize it */}
              <img src={preview} alt={dict.v2.cropPreview} className="block w-full" draggable={false} />
              {rect.width > 0 && rect.height > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute border-2 border-accent bg-accent/15"
                  style={{
                    left: `${(rect.x / natural.w) * 100}%`,
                    top: `${(rect.y / natural.h) * 100}%`,
                    width: `${(rect.width / natural.w) * 100}%`,
                    height: `${(rect.height / natural.h) * 100}%`,
                  }}
                />
              )}
            </div>
          )}

          <p className="text-xs text-muted">
            {dict.v2.cropHint} {natural.w > 0 && `${natural.w} × ${natural.h} px`}
          </p>

          <div className="flex flex-wrap items-end gap-4">
            <NumberInput label="X" value={Math.round(rect.x)} min={0} onChange={(v) => setRect((r) => ({ ...r, x: v }))} />
            <NumberInput label="Y" value={Math.round(rect.y)} min={0} onChange={(v) => setRect((r) => ({ ...r, y: v }))} />
            <NumberInput label={dict.v2.width} value={Math.round(rect.width)} min={1} onChange={(v) => setRect((r) => ({ ...r, width: v }))} />
            <NumberInput label={dict.v2.height} value={Math.round(rect.height)} min={1} onChange={(v) => setRect((r) => ({ ...r, height: v }))} />
            <Button tone="quiet" onClick={resetSelection} className="mb-0.5">
              {dict.v2.selectAll}
            </Button>
          </div>

          <div className="flex flex-wrap items-end gap-4">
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