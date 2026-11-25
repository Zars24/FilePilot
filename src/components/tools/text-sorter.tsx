"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { sortLines, splitLines, type SortMode } from "@/features/text/lines";
import { Checkbox, Select } from "@/components/tools/controls";
import {
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const MODES: { value: SortMode; label: string }[] = [
  { value: "asc", label: "A → Z" },
  { value: "desc", label: "Z → A" },
  { value: "natural", label: "Natural (item 2 before item 10)" },
  { value: "length", label: "Shortest first" },
  { value: "reverse", label: "Reverse the current order" },
  { value: "shuffle", label: "Shuffle randomly" },
];

export function TextSorterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [mode, setMode] = useState<SortMode>("asc");
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [unique, setUnique] = useState(false);

  const output = useMemo(
    () => (text === "" ? "" : sortLines(text, { mode, ignoreCase, unique })),
    [text, mode, ignoreCase, unique],
  );

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Input — one item per line"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={10}
        placeholder={"banana\nApple\ncherry"}
      />

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Order")}</span>
          <Select
            value={mode}
            onChange={(value) => setMode(value as SortMode)}
            options={MODES}
            ariaLabel="Sort order"
          />
        </label>
        <Checkbox label="Ignore letter case" checked={ignoreCase} onChange={setIgnoreCase} />
        <Checkbox label="Remove duplicates" checked={unique} onChange={setUnique} />
        <LoadTextButton onText={setText} />
      </div>

      <p className="font-mono text-meta text-muted">{splitLines(text).length} lines in</p>

      <OutputArea label="Sorted" value={output} filename="sorted.txt" rows={10} />
    </TextWorkbench>
  );
}