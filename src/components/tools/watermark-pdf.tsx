"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { ColorInput, Setting, Slider } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { watermarkPDF } from "@/features/pdf/edit";
import { hexToRgb } from "@/lib/color";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function WatermarkPDFTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [text, setText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(20);
  const [fontSize, setFontSize] = useState(48);
  const [angle, setAngle] = useState(-45);
  const [color, setColor] = useState("#7a5620");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      if (!text.trim()) throw new Error(translateLabel(dict, "Enter watermark text."));
      onProgress(file.name, 15);

      const buf = await file.arrayBuffer();
      const data = await watermarkPDF(buf, {
        text,
        opacity: opacity / 100,
        fontSize,
        angle,
        color: hexToRgb(color),
      });
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 100);

      return [
        {
          name: `${file.name.replace(/\.pdf$/i, "")}-watermarked.pdf`,
          blob: new Blob([data.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [text, opacity, fontSize, angle, color, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      canRun={text.trim().length > 0}
      settings={
        <div className="flex flex-col gap-4">
          <Setting label={dict.v2.text}>
            <Field
              type="text"
              value={text}
              maxLength={120}
              onChange={(e) => setText(e.target.value)}
              className="max-w-96"
            />
          </Setting>
          <div className="flex flex-wrap gap-6">
            <Slider label={dict.v2.opacity} value={opacity} min={5} max={100} suffix="%" onChange={setOpacity} />
            <Slider label={dict.v2.fontSize} value={fontSize} min={12} max={120} onChange={setFontSize} />
            <Slider label={dict.v2.angle} value={angle} min={-90} max={90} onChange={setAngle} />
            <ColorInput label={dict.v2.color} value={color} onChange={setColor} />
          </div>
        </div>
      }
    />
  );
}