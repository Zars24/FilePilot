"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { formatJson, type JsonIndent } from "@/features/data/json";
import { Checkbox, Select } from "@/components/tools/controls";
import { Button } from "@/components/ui/primitives";
import {
  CopyButton,
  ErrorNote,
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `{"name":"FilePilot","tools":24,"local":true,"tags":["pdf","text","developer"]}`;

const INDENTS: { value: JsonIndent; label: string }[] = [
  { value: 2, label: "2 spaces" },
  { value: 4, label: "4 spaces" },
  { value: "tab", label: "Tabs" },
  { value: "minify", label: "Minify (one line)" },
];

export function JsonFormatterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [indent, setIndent] = useState<JsonIndent>(2);
  const [sortKeys, setSortKeys] = useState(false);

  const result = useMemo(() => (text.trim() ? formatJson(text, indent, sortKeys) : null), [text, indent, sortKeys]);
  const valid = result?.ok === true;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Indent")}</span>
          <Select
            value={String(indent)}
            onChange={(value) => setIndent(value === "tab" || value === "minify" ? value : (Number(value) as 2 | 4))}
            options={INDENTS.map((o) => ({ value: String(o.value), label: o.label }))}
            ariaLabel="Indentation"
          />
        </label>
        <Checkbox label="Sort keys A → Z" checked={sortKeys} onChange={setSortKeys} />
        <LoadTextButton onText={setText} label="Load .json" />
        <Button tone="quiet" onClick={() => setText("")}>
          {dict.tool.clear}
        </Button>
      </div>

      <TextArea
        label="JSON input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
        invalid={result !== null && !result.ok}
        placeholder='{"key": "value"}'
      />

      {result && !result.ok && (
        <div className="flex flex-col gap-2">
          <ErrorNote>
            {result.error}
            {result.line ? ` (line ${result.line}, column ${result.column})` : ""}
          </ErrorNote>
        </div>
      )}

      {valid && (
        <StatGrid
          items={[
            { label: "Keys", value: result.keys.toLocaleString("en-US") },
            { label: "Depth", value: result.depth },
            { label: "Output size", value: `${result.output.length.toLocaleString("en-US")} chars` },
          ]}
        />
      )}

      <OutputArea
        label="Formatted JSON"
        value={result?.ok ? result.output : ""}
        filename="formatted.json"
        mime="application/json;charset=utf-8"
        rows={16}
        actions={valid ? <CopyButton value={result.output} label="Copy JSON" /> : undefined}
      />
    </TextWorkbench>
  );
}