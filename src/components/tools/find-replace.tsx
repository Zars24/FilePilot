"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { findReplace } from "@/features/text/lines";
import { Checkbox } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

export function FindReplaceTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);

  const result = useMemo(
    () => findReplace(text, find, replacement, { regex, caseSensitive, wholeWord }),
    [text, find, replacement, regex, caseSensitive, wholeWord],
  );

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={8}
        mono={false}
        placeholder="Paste the text to edit."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Find")}</span>
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={regex ? "\\bw{3}\\b" : "text to find"}
            className="rounded-xs border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink placeholder:text-muted"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Replace with")}</span>
          <input
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
            placeholder={regex ? "use $1 for groups" : "leave empty to delete"}
            className="rounded-xs border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink placeholder:text-muted"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Checkbox label="Regular expression" checked={regex} onChange={setRegex} />
        <Checkbox label="Match case" checked={caseSensitive} onChange={setCaseSensitive} />
        <Checkbox label="Whole words only" checked={wholeWord} onChange={setWholeWord} />
        <LoadTextButton onText={setText} />
      </div>

      {result.error ? (
        <ErrorNote>{result.error}</ErrorNote>
      ) : (
        <p className="font-mono text-meta text-muted">
          {result.count.toLocaleString("en-US")} replacement{result.count === 1 ? "" : "s"}
        </p>
      )}

      <OutputArea label="Result" value={result.error ? "" : result.output} filename="replaced.txt" rows={8} />

      {regex && (
        <p className="text-xs text-muted">
          Regex mode supports $1–$9 groups, $&amp; for the whole match, and $$ for a literal dollar
          sign.
        </p>
      )}
    </TextWorkbench>
  );
}