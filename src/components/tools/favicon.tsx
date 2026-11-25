"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Checkbox, ColorInput, Setting } from "@/components/tools/controls";
import { createZip } from "@/features/archive/zip";
import { makeFavicon, type FaviconSize } from "@/features/image/transform";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const SIZES: { size: FaviconSize; label: string }[] = [
  { size: 16, label: "16 × 16" },
  { size: 32, label: "32 × 32" },
  { size: 48, label: "48 × 48" },
  { size: 64, label: "64 × 64" },
  { size: 180, label: "180 × 180 (Apple)" },
  { size: 192, label: "192 × 192 (Android)" },
  { size: 512, label: "512 × 512 (PWA)" },
];

export function FaviconTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [selected, setSelected] = useState<FaviconSize[]>([16, 32, 180, 512]);
  const [useBackground, setUseBackground] = useState(false);
  const [background, setBackground] = useState("#f3f0e9");

  const toggle = (size: FaviconSize) =>
    setSelected((prev) => (prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]));

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      if (selected.length === 0) throw new Error(translateLabel(dict, "Pick at least one icon size."));
      const sizes = [...selected].sort((a, b) => a - b);
      const bg = useBackground ? background : null;

      const rendered: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < sizes.length; i++) {
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        const blob = await makeFavicon(file, sizes[i], bg);
        rendered.push({ name: `favicon-${sizes[i]}x${sizes[i]}.png`, blob });
        onProgress(file.name, ((i + 1) / sizes.length) * 90);
      }

      const entries = await Promise.all(
        rendered.map(async (r) => ({
          name: r.name,
          data: new Uint8Array(await r.blob.arrayBuffer()),
        })),
      );
      const zip = await createZip(entries);
      onProgress(file.name, 100);

      // Every icon plus the ZIP, so a single icon can be grabbed directly.
      return [
        ...rendered.map((r) => ({ name: r.name, blob: r.blob, mime: "image/png" })),
        { name: "favicons.zip", blob: zip, mime: "application/zip" },
      ];
    },
    [selected, useBackground, background, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["image/jpeg", "image/png", "image/webp"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.imageBytes}
      process={process}
      canRun={selected.length > 0}
      settings={
        <div className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm text-ink">{dict.v2.iconSizes}</legend>
            <div className="flex flex-wrap gap-3">
              {SIZES.map((s) => (
                <Checkbox
                  key={s.size}
                  label={s.label}
                  checked={selected.includes(s.size)}
                  onChange={() => toggle(s.size)}
                />
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-4">
            <div className="pb-2">
              <Checkbox label={dict.v2.addBackground} checked={useBackground} onChange={setUseBackground} />
            </div>
            {useBackground && (
              <Setting label={dict.v2.background}>
                <ColorInput label={dict.v2.background} value={background} onChange={setBackground} />
              </Setting>
            )}
          </div>
        </div>
      }
    />
  );
}