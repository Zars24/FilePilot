"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { cleanText, type CleanOptions } from "@/features/text/lines";
import { Checkbox } from "@/components/tools/controls";
import {
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const OPTIONS: { key: keyof CleanOptions; label: string; hint: string }[] = [
  { key: "trimLines", label: "Trim each line", hint: "Remove leading and trailing spaces per line" },
  { key: "collapseSpaces", label: "Collapse repeated spaces", hint: "Tabs and runs of spaces become one space" },
  { key: "removeBlankLines", label: "Remove blank lines", hint: "Drop empty lines entirely" },
  { key: "stripHtml", label: "Strip HTML tags", hint: "Turn <b>bold</b> into bold" },
  { key: "removeZeroWidth", label: "Remove hidden characters", hint: "Zero-width spaces, soft hyphens, BOM" },
  { key: "normalizeQuotes", label: "Straighten smart quotes", hint: "“curly” becomes \"straight\"" },
];

const DEFAULTS: CleanOptions = {
  trimLines: true,
  collapseSpaces: true,
  removeBlankLines: true,
  stripHtml: false,
  removeZeroWidth: true,
  normalizeQuotes: false,
};

export function TextCleanerTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [options, setOptions] = useState<CleanOptions>(DEFAULTS);

  const output = useMemo(() => cleanText(text, options), [text, options]);

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={10}
        placeholder="Paste messy text here."
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-mono text-meta text-muted">{translateLabel(dict, "What to clean")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {OPTIONS.map((option) => (
            <Checkbox
              key={option.key}
              label={option.label}
              checked={options[option.key]}
              onChange={(checked) => setOptions((o) => ({ ...o, [option.key]: checked }))}
            />
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <LoadTextButton onText={setText} />
      </div>

      <StatGrid
        items={[
          { label: "Before", value: text.length.toLocaleString("en-US") },
          { label: "After", value: output.length.toLocaleString("en-US") },
          { label: "Removed", value: Math.max(0, text.length - output.length).toLocaleString("en-US") },
        ]}
      />

      <OutputArea label="Cleaned" value={output} filename="cleaned.txt" rows={10} />
    </TextWorkbench>
  );
}