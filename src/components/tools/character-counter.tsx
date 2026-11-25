"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { countText } from "@/features/text/count";
import { ErrorNote, StatGrid, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

// Popular platform limits, so the character counter answers the actual question
// ("does this fit?") instead of only printing a number.
const PRESETS = [
  { label: "Custom", value: 0 },
  { label: "X / Twitter post", value: 280 },
  { label: "SMS", value: 160 },
  { label: "Meta description", value: 160 },
  { label: "SEO title", value: 60 },
  { label: "Instagram caption", value: 2200 },
  { label: "LinkedIn post", value: 3000 },
] as const;

export function CharacterCounterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [limit, setLimit] = useState(280);
  const [preset, setPreset] = useState(280);
  const stats = useMemo(() => countText(text), [text]);

  const remaining = limit - stats.characters;
  const over = remaining < 0;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Limit preset")}</span>
          <select
            value={preset}
            onChange={(e) => {
              const value = Number(e.target.value);
              setPreset(value);
              if (value > 0) setLimit(value);
            }}
            className="min-h-11 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink sm:min-h-9"
          >
            {PRESETS.map((p) => (
              <option key={p.label} value={p.value}>
                {p.value > 0 ? `${translateLabel(dict, p.label)} (${p.value})` : translateLabel(dict, p.label)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Character limit")}</span>
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => {
              setLimit(Math.max(1, Number(e.target.value) || 1));
              setPreset(0);
            }}
            className="w-28 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
      </div>

      <TextArea
        label="Text"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={10}
        mono={false}
        invalid={over}
        placeholder="Type or paste text to count its characters."
      />

      <div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(stats.characters, limit)}
          aria-label={translateLabel(dict, "Characters used")}
          className="h-1.5 overflow-hidden rounded-full bg-rule"
        >
          <div
            className={`h-full rounded-full ${over ? "bg-danger" : "bg-progress"}`}
            style={{ width: `${Math.min(100, (stats.characters / limit) * 100)}%` }}
          />
        </div>
        <p className={`mt-1.5 font-mono text-xs ${over ? "text-danger-text" : "text-muted"}`}>
          {over
            ? `${Math.abs(remaining).toLocaleString("en-US")} over the limit of ${limit.toLocaleString("en-US")}`
            : `${remaining.toLocaleString("en-US")} characters left of ${limit.toLocaleString("en-US")}`}
        </p>
      </div>

      {over && <ErrorNote>The text exceeds the limit. Trim {Math.abs(remaining)} characters to fit.</ErrorNote>}

      <StatGrid
        items={[
          { label: "Characters", value: stats.characters.toLocaleString("en-US") },
          { label: "No spaces", value: stats.charactersNoSpaces.toLocaleString("en-US") },
          { label: "With spaces", value: stats.characters.toLocaleString("en-US") },
          { label: "Words", value: stats.words.toLocaleString("en-US") },
          { label: "Lines", value: stats.lines.toLocaleString("en-US") },
          { label: "Paragraphs", value: stats.paragraphs.toLocaleString("en-US") },
        ]}
      />
    </TextWorkbench>
  );
}