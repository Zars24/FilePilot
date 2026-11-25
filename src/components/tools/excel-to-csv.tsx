"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { readZip } from "@/features/doc/ooxml";
import { readXlsx } from "@/features/doc/sheet";
import { toCsv, type CsvDialect } from "@/features/doc/csv";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const DELIMITERS = [
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "tab", label: "Tab" },
];

export function ExcelToCsvTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [delimiter, setDelimiter] = useState(",");
  const [allSheets, setAllSheets] = useState(false);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 25);
      const sheets = readXlsx(readZip(await file.arrayBuffer()));
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      if (sheets.length === 0) throw new Error(translateLabel(dict, "This workbook has no readable sheets."));
      onProgress(file.name, 70);

      const sep = (delimiter === "tab" ? "\t" : delimiter) as CsvDialect;
      const chosen = allSheets ? sheets : sheets.slice(0, 1);
      const results = chosen.map((sheet, index) => {
        const name = chosen.length === 1 ? baseName(file.name) : `${baseName(file.name)}-${index + 1}`;
        return {
          name: `${name}.csv`,
          blob: new Blob(["\uFEFF" + toCsv(sheet.rows, sep)], { type: "text/csv;charset=utf-8" }),
          mime: "text/csv",
        };
      });
      onProgress(file.name, 100);
      return results;
    },
    [delimiter, allSheets, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.docBytes}
      process={process}
      sortable={false}
      settings={
        <div className="flex flex-wrap gap-5">
          <Setting label="Column separator">
            <Select value={delimiter} onChange={setDelimiter} options={DELIMITERS} ariaLabel="Column separator" />
          </Setting>
          <Setting label="Sheets">
            <Select
              value={allSheets ? "all" : "first"}
              onChange={(v) => setAllSheets(v === "all")}
              options={[
                { value: "first", label: "First sheet only" },
                { value: "all", label: "One CSV per sheet" },
              ]}
              ariaLabel="Sheets"
            />
          </Setting>
        </div>
      }
    />
  );
}