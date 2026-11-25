"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { ColorInput, NumberInput, Select, Setting, Slider } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { addPageNumbers } from "@/features/pdf/edit";
import { hexToRgb } from "@/lib/color";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const POSITIONS = [
  { value: "bottom-center", label: "Bottom centre" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "top-center", label: "Top centre" },
];

export function PageNumbersTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [pattern, setPattern] = useState("{n} / {total}");
  const [start, setStart] = useState(1);
  const [skipFirst, setSkipFirst] = useState(0);
  const [position, setPosition] = useState("bottom-center");
  const [fontSize, setFontSize] = useState(11);
  const [color, setColor] = useState("#15160f");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      if (!pattern.trim()) throw new Error(translateLabel(dict, "Enter a page number format."));
      onProgress(file.name, 20);

      const buf = await file.arrayBuffer();
      const data = await addPageNumbers(buf, {
        pattern,
        start: Math.max(1, start),
        skipFirst: Math.max(0, skipFirst),
        position: position as "bottom-center",
        fontSize,
        color: hexToRgb(color),
      });
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 100);

      return [
        {
          name: `${file.name.replace(/\.pdf$/i, "")}-numbered.pdf`,
          blob: new Blob([data.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [pattern, start, skipFirst, position, fontSize, color, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      canRun={pattern.trim().length > 0}
      settings={
        <div className="flex flex-col gap-4">
          <Setting label={dict.v2.formatPattern} hint={dict.v2.formatPatternHint}>
            <Field
              type="text"
              value={pattern}
              maxLength={60}
              onChange={(e) => setPattern(e.target.value)}
              className="max-w-72"
            />
          </Setting>
          <div className="flex flex-wrap gap-4">
            <Select value={position} onChange={setPosition} options={POSITIONS} ariaLabel={dict.v2.position} />
            <NumberInput label={dict.v2.startAt} value={start} min={1} onChange={setStart} />
            <NumberInput label={dict.v2.skipFirst} value={skipFirst} min={0} onChange={setSkipFirst} />
            <Slider label={dict.v2.fontSize} value={fontSize} min={6} max={36} onChange={setFontSize} />
            <ColorInput label={dict.v2.color} value={color} onChange={setColor} />
          </div>
        </div>
      }
    />
  );
}