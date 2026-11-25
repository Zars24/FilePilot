"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { yamlToJson } from "@/features/data/yaml";
import { Select } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `name: FilePilot
version: 2
local: true
categories:
  - text
  - developer
legacy: &legacy
  mode: offline
mirror: *legacy`;

export function YamlToJsonTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [indent, setIndent] = useState<2 | 4>(2);

  const result = useMemo(() => (text.trim() ? yamlToJson(text, indent) : null), [text, indent]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "JSON indent")}</span>
          <Select
            value={String(indent)}
            onChange={(value) => setIndent(Number(value) as 2 | 4)}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
            ]}
            ariaLabel="Indent"
          />
        </label>
        <LoadTextButton onText={setText} label="Load .yaml" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea
          label="YAML input"
          value={text}
          onChange={setText}
          onDropText={setText}
          rows={16}
          invalid={result !== null && !result.ok}
          placeholder="key: value"
        />

        <div className="flex flex-col gap-2">
          <TextArea
            label="JSON output"
            value={result?.ok ? result.output : ""}
            readOnly
            rows={16}
          />
          <OutputArea
            label="Save"
            value={result?.ok ? result.output : ""}
            filename="converted.json"
            mime="application/json;charset=utf-8"
            rows={1}
          />
        </div>
      </div>

      {result && !result.ok && (
        <ErrorNote>
          {result.error}
          {result.line ? ` (line ${result.line}${result.column ? `, column ${result.column}` : ""})` : ""}
        </ErrorNote>
      )}

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "Multiple documents separated by --- become a JSON array. Anchors and aliases are resolved by the parser.",
        )}
      </p>
    </TextWorkbench>
  );
}