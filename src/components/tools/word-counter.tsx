"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { countText } from "@/features/text/count";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

export function WordCounterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [limit, setLimit] = useState("");
  const stats = useMemo(() => countText(text), [text]);

  const limitValue = Number(limit);
  const overLimit = limit !== "" && Number.isFinite(limitValue) && limitValue > 0 && stats.words > limitValue;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Word limit (optional)")}</span>
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="e.g. 500"
            className="w-32 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted"
          />
        </label>
        <LoadTextButton onText={setText} />
      </div>

      <TextArea
        label="Text"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
        mono={false}
        placeholder="Type or paste your text here. It never leaves this page."
      />

      {overLimit && (
        <ErrorNote>
          {stats.words.toLocaleString("en-US")} {translateLabel(dict, "words")} -{" "}
          {Math.round(((stats.words - limitValue) / limitValue) * 100)}%{" "}
          {translateLabel(dict, "over your")} {limitValue.toLocaleString("en-US")}{" "}
          {translateLabel(dict, "word limit.")}
        </ErrorNote>
      )}

      <StatGrid
        items={[
          { label: "Words", value: stats.words.toLocaleString("en-US") },
          { label: "Characters", value: stats.characters.toLocaleString("en-US") },
          { label: "No spaces", value: stats.charactersNoSpaces.toLocaleString("en-US") },
          { label: "Sentences", value: stats.sentences.toLocaleString("en-US") },
          { label: "Paragraphs", value: stats.paragraphs.toLocaleString("en-US") },
          { label: "Lines", value: stats.lines.toLocaleString("en-US") },
          { label: "Reading time", value: `${stats.readingMinutes} min` },
          { label: "Speaking time", value: `${stats.speakingMinutes} min` },
        ]}
      />

      {limit !== "" && (
        <div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={limitValue || 1}
            aria-valuenow={Math.min(stats.words, limitValue || 1)}
            aria-label={translateLabel(dict, "Word limit usage")}
            className="h-1.5 overflow-hidden rounded-full bg-rule"
          >
            <div
              className={`h-full rounded-full ${overLimit ? "bg-danger" : "bg-progress"}`}
              style={{ width: `${Math.min(100, (stats.words / (limitValue || 1)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <OutputArea label="Copy the text" value={text} filename="text.txt" rows={6} />
    </TextWorkbench>
  );
}