"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { hexToRgb, rgbToHex } from "@/lib/color";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";

type Picked = { hex: string; rgb: string; hsl: string };

function toHsl(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

// No file output, so this tool renders its own panel instead of ToolShell.
export function ColorPickerTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [preview, setPreview] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const onFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    if (file.size > LIMITS.imageBytes) {
      setError(`${file.name} is larger than the ${Math.round(LIMITS.imageBytes / 1024 / 1024)} MB limit.`);
      return;
    }
    setError(null);
    setPicked(null);
    setLoading(true);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setPreview(url);
      setLoading(false);
    };
    img.onerror = () => {
      setError(dict.states.error);
      setLoading(false);
    };
    img.src = url;
  }, [dict.states.error]);

  const pick = (clientX: number, clientY: number) => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !img.naturalWidth) return;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const box = img.getBoundingClientRect();
    const x = Math.floor(((clientX - box.left) / box.width) * img.naturalWidth);
    const y = Math.floor(((clientY - box.top) / box.height) * img.naturalHeight);
    if (x < 0 || y < 0 || x >= img.naturalWidth || y >= img.naturalHeight) return;
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex({ r, g, b });
    setPicked({ hex, rgb: `rgb(${r}, ${g}, ${b})`, hsl: toHsl(hex) });
  };

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError(dict.v2.copyFailed);
    }
  };

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={dict.tools[tool.slug].title}>
      {!preview && (
        <Dropzone accept={["image/jpeg", "image/png", "image/webp"]} multiple={false} onFiles={onFiles} />
      )}

      {error && (
        <Panel className="border-l-2 border-l-danger p-4">
          <p role="alert" className="text-sm text-danger">{error}</p>
        </Panel>
      )}

      {loading && <p className="text-sm text-muted">{dict.states.loading}</p>}

      {preview && (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted">{dict.v2.pickHint}</p>
          <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
            <div className="overflow-hidden rounded-[2px] border border-rule bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element -- blob: object URL, next/image cannot optimize it */}
              <img
                ref={imgRef}
                src={preview}
                alt={dict.v2.pickHint}
                crossOrigin="anonymous"
                onPointerDown={(e) => pick(e.clientX, e.clientY)}
                onPointerMove={(e) => {
                  if (e.buttons === 1) pick(e.clientX, e.clientY);
                }}
                className="block max-h-[60vh] w-full cursor-crosshair object-contain"
                draggable={false}
              />
            </div>

            <div className="flex flex-col gap-3">
              <div
                aria-hidden="true"
                className="h-20 rounded-[2px] border border-rule"
                style={{ background: picked?.hex ?? "transparent" }}
              />
              {picked ? (
                <dl className="flex flex-col gap-px overflow-hidden rounded-[2px] border border-rule bg-rule">
                  {[
                    { label: "HEX", value: picked.hex },
                    { label: "RGB", value: picked.rgb },
                    { label: "HSL", value: picked.hsl },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-2 bg-surface px-3 py-2">
                      <dt className="font-mono text-[11px] text-muted">{row.label}</dt>
                      <dd className="flex items-center gap-2">
                        <span className="font-mono text-xs text-ink">{row.value}</span>
                        <Button
                          tone="quiet"
                          className="px-1.5 py-1 text-[11px]"
                          onClick={() => copy(row.label, row.value)}
                          aria-label={`${dict.v2.copy} ${row.label}`}
                        >
                          {copied === row.label ? dict.v2.copied : dict.v2.copy}
                        </Button>
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted">{dict.v2.noColorYet}</p>
              )}

              <Button
                tone="quiet"
                onClick={() => {
                  setPreview(null);
                  setPicked(null);
                }}
              >
                {dict.tool.startAgain}
              </Button>
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}