"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Select, Setting, baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { parseCsv, type CsvDialect } from "@/features/doc/csv";
import { buildXlsx } from "@/features/doc/sheet";
import { writeZip } from "@/features/doc/ooxml";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

const DELIMITERS = [
  { value: "auto", label: "Detect automatically" },
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "tab", label: "Tab" },
];

export function CsvToExcelTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [delimiter, setDelimiter] = useState("auto");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 20);
      const text = await file.text();
      const dialect = delimiter === "auto" ? undefined : ((delimiter === "tab" ? "\t" : delimiter) as CsvDialect);
      const rows = parseCsv(text, dialect);
      if (rows.length === 0) throw new Error(translateLabel(dict, "No rows found in this CSV file."));
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 70);

      const blob = writeZip(
        buildXlsx(rows),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      onProgress(file.name, 100);
      return [
        {
          name: `${baseName(file.name)}.xlsx`,
          blob,
          mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      ];
    },
    [delimiter, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["text/csv", "text/plain"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.textBytes}
      process={process}
      settings={
        <Setting
          label="Column separator"
          hint="Quoted fields, embedded newlines and escaped quotes are handled the standard way."
        >
          <Select value={delimiter} onChange={setDelimiter} options={DELIMITERS} ariaLabel="Column separator" />
        </Setting>
      }
    />
  );
}