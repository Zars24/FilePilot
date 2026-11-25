"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { jsonToRows } from "@/features/data/json";
import { toCsv, type CsvDialect } from "@/features/doc/csv";
import { Select } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `[
  { "name": "Ada Lovelace", "role": "Analyst", "active": true, "tags": ["math", "notes"] },
  { "name": "Grace Hopper", "role": "Engineer", "active": true }
]`;

const DELIMITERS: { value: CsvDialect; label: string }[] = [
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "\t", label: "Tab" },
];

export function JsonToCsvTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [delimiter, setDelimiter] = useState<CsvDialect>(",");

  const parsed = useMemo(() => (text.trim() ? jsonToRows(text) : null), [text]);
  const csv = useMemo(() => (parsed && parsed.rows.length > 0 ? toCsv(parsed.rows, delimiter) : ""), [parsed, delimiter]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Delimiter")}</span>
          <Select
            value={delimiter}
            onChange={(value) => setDelimiter(value as CsvDialect)}
            options={DELIMITERS}
            ariaLabel="Delimiter"
          />
        </label>
        <LoadTextButton onText={setText} label="Load .json" />
      </div>

      <TextArea
        label="JSON input — an array of objects"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
        invalid={parsed !== null && Boolean(parsed.error)}
        placeholder='[{"name":"Ada","role":"Analyst"}]'
      />

      {parsed?.error && <ErrorNote>{parsed.error}</ErrorNote>}

      {parsed && parsed.rows.length > 0 && (
        <StatGrid
          items={[
            { label: "Rows", value: (parsed.rows.length - 1).toLocaleString("en-US") },
            { label: "Columns", value: parsed.rows[0].length.toLocaleString("en-US") },
            { label: "Output size", value: `${csv.length.toLocaleString("en-US")} chars` },
          ]}
        />
      )}

      <OutputArea label="CSV" value={csv} filename="converted.csv" mime="text/csv;charset=utf-8" rows={14} />

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "Nested objects become dotted column names; arrays are kept as JSON text so no value is lost. Missing keys leave an empty cell.",
        )}
      </p>
    </TextWorkbench>
  );
}