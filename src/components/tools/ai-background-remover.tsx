"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { ColorInput, Setting, Select } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { applyMatte, canvasToBlob, mattePixels, pixelsToCanvas, readPixels } from "@/features/ai/tasks";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function AiBackgroundRemoverTool({ tool }: { tool: ToolMeta }) {
  const [mode, setMode] = useState("transparent");
  const [colour, setColour] = useState("#ffffff");

  const process = useCallback(
    async (files: File[], onProgress: (file: string, pct: number) => void): Promise<ToolResult[]> => {
      const results: ToolResult[] = [];
      for (const [i, file] of files.entries()) {
        const report = (pct: number) => onProgress(file.name, ((i + pct / 100) / files.length) * 100);
        report(0);

        const source = await readPixels(file, 1024);
        const mask = await mattePixels(source, (pct) => report(pct * 0.9));
        const cut = applyMatte(source, mask, mode === "colour" ? colour : undefined);

        const canvas = pixelsToCanvas(cut);
        const blob = await canvasToBlob(canvas, "image/png");
        canvas.width = 0;
        canvas.height = 0;

        const name = file.name.replace(/\.[^.]+$/, "");
        results.push({ name: `${name}-cutout.png`, blob, mime: "image/png" });
        report(100);
      }
      return results;
    },
    [mode, colour],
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
          <Setting label="Background">
            <Select
              value={mode}
              onChange={setMode}
              options={[
                { value: "transparent", label: "Transparent" },
                { value: "colour", label: "Solid colour" },
              ]}
            />
          </Setting>
          {mode === "colour" && <ColorInput label="Background colour" value={colour} onChange={setColour} />}
          <p className="text-xs leading-relaxed text-muted">
            U²-Net portable (4.4 MB, downloaded once) finds the main subject and cuts around it. It works best on
            people and single objects; busy scenes with several subjects may need manual touch-up.
          </p>
        </div>
      }
    />
  );
}
