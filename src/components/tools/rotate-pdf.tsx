"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { rotatePDF } from "@/features/pdf/write";
import { getPageCount } from "@/features/pdf/render";
import { parsePageRanges, expandRanges } from "@/features/pdf/lib/ranges";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const ANGLES = [
  { value: "90", label: "90° clockwise" },
  { value: "180", label: "180°" },
  { value: "270", label: "90° counter-clockwise" },
];

export function RotatePDFTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [angle, setAngle] = useState("90");
  const [range, setRange] = useState("");
  const [totalPages, setTotalPages] = useState<number | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    setTotalPages(null);
    setRange("");
    if (!files[0]) return;
    try {
      setTotalPages(await getPageCount(await files[0].arrayBuffer()));
    } catch {
      setTotalPages(null);
    }
  }, []);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 10);
      const buf = await file.arrayBuffer();
      const pages = await getPageCount(buf);
      onProgress(file.name, 40);

      const targets = range.trim()
        ? expandRanges(parsePageRanges(range, pages))
        : Array.from({ length: pages }, (_, i) => i + 1);
      if (targets.length === 0) throw new Error(translateLabel(dict, "No valid pages in that range."));

      const degrees = Number(angle) as 90 | 180 | 270;
      const data = await rotatePDF(
        buf,
        targets.map((page) => ({ page, degrees })),
      );
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 100);

      return [
        {
          name: `${file.name.replace(/\.pdf$/i, "")}-rotated.pdf`,
          blob: new Blob([data.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [angle, range, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      onFiles={onFiles}
      settings={
        <div className="flex flex-wrap gap-4">
          <Setting label={dict.tool.rotate}>
            <Select value={angle} onChange={setAngle} options={ANGLES} ariaLabel={dict.tool.rotate} />
          </Setting>
          <Setting
            label={dict.tool.pageRange}
            hint={totalPages ? `${dict.tool.pages}: ${totalPages}` : undefined}
          >
            <Field
              type="text"
              placeholder={dict.tool.pageRangePlaceholder}
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="w-56"
            />
          </Setting>
        </div>
      }
    />
  );
}