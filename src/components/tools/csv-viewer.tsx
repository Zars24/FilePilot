"use client";

import { useCallback, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { Select, Setting, baseName } from "@/components/tools/controls";
import { downloadBlob } from "@/components/files/result-panel";
import { LIMITS } from "@/lib/files/validate";
import { detectDelimiter, parseCsv, toCsv, type CsvDialect } from "@/features/doc/csv";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";

const DELIMITERS = [
  { value: "auto", label: "Detect automatically" },
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "tab", label: "Tab" },
];

const PREVIEW_ROWS = 250;

type Loaded = {
  name: string;
  text: string;
  rows: string[][];
  dialect: string;
  bytes: number;
};

export function CsvViewerTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [data, setData] = useState<Loaded | null>(null);
  const [delimiter, setDelimiter] = useState("auto");
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const title = dict.tools[tool.slug].title;

  const read = useCallback((name: string, text: string, choice: string): Loaded | null => {
    const detected = detectDelimiter(text);
    const dialect = choice === "auto" ? detected : ((choice === "tab" ? "\t" : choice) as CsvDialect);
    const rows = parseCsv(text, dialect);
    if (rows.length === 0) {
      setError(translateLabel(dict, "No rows found. Check the separator."));
      return null;
    }
    return {
      name,
      text,
      rows,
      dialect: dialect === "\t" ? "Tab" : dialect === ";" ? "Semicolon" : "Comma",
      bytes: text.length,
    };
  }, [dict]);

  const load = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    if (file.size > LIMITS.textBytes) {
      setError(dict.tool.tooLarge(file.name, Math.round(LIMITS.textBytes / 1024 / 1024)));
      return;
    }
    try {
      const loaded = read(baseName(file.name), await file.text(), "auto");
      if (!loaded) return;
      setError(null);
      setShowAll(false);
      setDelimiter("auto");
      setData(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.states.error);
    }
  }, [read, dict]);

  const width = data ? Math.max(...data.rows.map((r) => r.length)) : 0;
  const visible = data ? (showAll ? data.rows : data.rows.slice(0, PREVIEW_ROWS)) : [];

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={title}>
      {!data && (
        <>
          <Dropzone accept={["text/csv", "text/plain"]} multiple={false} onFiles={(f) => void load(f)} />
          {error && (
            <Panel className="border-l-2 border-l-danger p-4">
              <p role="alert" className="text-sm text-danger-text">{error}</p>
            </Panel>
          )}
        </>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-ink">{data.name}.csv</p>
              <p className="font-mono text-meta text-muted">
                {data.rows.length} {translateLabel(dict, "rows")} · {width} {translateLabel(dict, "columns")} ·{" "}
                {translateLabel(dict, data.dialect)}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Setting label="Separator">
                <Select
                  value={delimiter}
                  onChange={(value) => {
                    setDelimiter(value);
                    const loaded = read(data.name, data.text, value);
                    if (loaded) setData(loaded);
                  }}
                  options={DELIMITERS}
                  ariaLabel="Separator"
                />
              </Setting>
              <Button
                tone="secondary"
                onClick={() =>
                  downloadBlob(new Blob([toCsv(data.rows)], { type: "text/csv;charset=utf-8" }), `${data.name}-clean.csv`)
                }
              >
                {translateLabel(dict, "Download cleaned CSV")}
              </Button>
              <Button tone="quiet" onClick={() => setData(null)}>
                {dict.tool.clear}
              </Button>
            </div>
          </div>

          <div className="max-h-[70vh] overflow-auto rounded-xs border border-rule">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 bg-canvas">
                <tr>
                  <th className="border-b border-r border-rule px-2 py-1.5 text-right font-mono text-meta text-muted">
                    #
                  </th>
                  {Array.from({ length: width }, (_, i) => (
                    <th
                      key={i}
                      className="border-b border-r border-rule px-2 py-1.5 text-left font-mono text-meta text-muted last:border-r-0"
                    >
                      {columnName(i)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row, r) => (
                  <tr key={r} className="odd:bg-canvas even:bg-surface">
                    <td className="border-b border-r border-rule px-2 py-1 text-right font-mono text-meta text-muted tabular-nums">
                      {r + 1}
                    </td>
                    {Array.from({ length: width }, (_, c) => (
                      <td
                        key={c}
                        className="max-w-72 truncate border-b border-r border-rule px-2 py-1 text-ink last:border-r-0"
                        title={row[c] ?? ""}
                      >
                        {row[c] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.rows.length > PREVIEW_ROWS && !showAll && (
            <div>
              <Button tone="quiet" onClick={() => setShowAll(true)}>
                {translateLabel(dict, "Show all")} {data.rows.length} {translateLabel(dict, "rows")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function columnName(index: number): string {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}