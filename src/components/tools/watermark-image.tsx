"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, ColorInput, Setting, Slider, baseName } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { watermarkImage } from "@/features/image/transform";
import { hexToRgb } from "@/lib/color";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const POSITIONS = [
  { label: "Top left", x: 0.15, y: 0.12 },
  { label: "Top right", x: 0.85, y: 0.12 },
  { label: "Centre", x: 0.5, y: 0.5 },
  { label: "Bottom left", x: 0.15, y: 0.88 },
  { label: "Bottom right", x: 0.85, y: 0.88 },
];

export function WatermarkImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [text, setText] = useState("© FilePilot");
  const [opacity, setOpacity] = useState(45);
  const [fontSize, setFontSize] = useState(42);
  const [color, setColor] = useState("#ffffff");
  const [posIndex, setPosIndex] = useState(2);
  const [angle, setAngle] = useState(0);
  const [tile, setTile] = useState(false);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      if (!text.trim()) throw new Error(translateLabel(dict, "Enter watermark text."));
      const results: ToolResult[] = [];
      const pos = POSITIONS[posIndex];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress(file.name, ((i + 0.3) / files.length) * 100);
        const blob = await watermarkImage(file, {
          text,
          opacity: opacity / 100,
          fontSize,
          color: hexToRgb(color),
          x: pos.x,
          y: pos.y,
          angle,
          tile,
        });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        onProgress(file.name, ((i + 1) / files.length) * 100);
        const ext = file.type === "image/jpeg" ? "jpg" : file.type === "image/webp" ? "webp" : "png";
        results.push({
          name: `${baseName(file.name)}-watermarked.${ext}`,
          blob,
          mime: blob.type,
        });
      }
      return results;
    },
    [text, opacity, fontSize, color, posIndex, angle, tile, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={true}
      maxFiles={LIMITS.maxFiles}
      maxBytes={LIMITS.imageBytes}
      process={process}
      canRun={text.trim().length > 0}
      settings={
        <div className="flex flex-col gap-4">
          <Setting label={dict.v2.text}>
            <Field
              type="text"
              value={text}
              maxLength={80}
              onChange={(e) => setText(e.target.value)}
              className="max-w-96"
            />
          </Setting>
          <div className="flex flex-wrap items-end gap-5">
            <Setting label={dict.v2.position}>
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((p, i) => (
                  <button
                    key={p.label}
                    type="button"
                    aria-pressed={posIndex === i}
                    onClick={() => setPosIndex(i)}
                    disabled={tile}
                    className={
                      "rounded-xs border px-2 py-1 text-xs transition-colors disabled:opacity-40 " +
                      (posIndex === i
                        ? "border-accent-text bg-accent/10 text-accent-text"
                        : "border-rule text-muted hover:text-ink")
                    }
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </Setting>
            <Checkbox label={dict.v2.tile} checked={tile} onChange={setTile} />
          </div>
          <div className="flex flex-wrap gap-6">
            <Slider label={dict.v2.opacity} value={opacity} min={5} max={100} suffix="%" onChange={setOpacity} />
            <Slider label={dict.v2.fontSize} value={fontSize} min={10} max={200} onChange={setFontSize} />
            <Slider label={dict.v2.angle} value={angle} min={-90} max={90} onChange={setAngle} />
            <ColorInput label={dict.v2.color} value={color} onChange={setColor} />
          </div>
        </div>
      }
    />
  );
}