"use client";

import { useMemo, useState } from "react";
import { cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { diffText, diffToUnified, type DiffKind } from "@/features/doc/text-diff";
import { Checkbox } from "@/components/tools/controls";
import {
  DownloadButton,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const MAX_LINES = 4000;

export function TextDiffCheckerTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);

  const tooBig = left.split("\n").length > MAX_LINES || right.split("\n").length > MAX_LINES;

  const result = useMemo(() => {
    if (tooBig) return null;
    const normalize = (text: string) => {
      let out = ignoreCase ? text.toLowerCase() : text;
      if (ignoreWhitespace) out = out.replace(/[^\S\n]+/g, " ").replace(/^ +| +$/gm, "");
      return out;
    };
    return diffText(normalize(left), normalize(right));
  }, [left, right, ignoreCase, ignoreWhitespace, tooBig]);

  const stats = result?.stats;

  return (
    <TextWorkbench label={label.title}>
      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea label="Original" value={left} onChange={setLeft} rows={9} placeholder="Paste the first version." />
        <TextArea label="Changed" value={right} onChange={setRight} rows={9} placeholder="Paste the second version." />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Checkbox label="Ignore letter case" checked={ignoreCase} onChange={setIgnoreCase} />
        <Checkbox
          label="Ignore extra spaces"
          checked={ignoreWhitespace}
          onChange={setIgnoreWhitespace}
        />
        {result && (
          <DownloadButton
            content={diffToUnified(result.lines, "original.txt", "changed.txt")}
            filename="diff.txt"
            label="Download diff"
          />
        )}
      </div>

      {tooBig && (
        <p role="alert" className="text-sm text-danger-text">
          {translateLabel(dict, "Each side is limited to")} {MAX_LINES.toLocaleString("en-US")}{" "}
          {translateLabel(dict, "lines so the comparison stays fast.")}
        </p>
      )}

      {stats && (
        <p className="font-mono text-meta text-muted">
          +{stats.added} added · −{stats.removed} removed · {stats.unchanged} unchanged
        </p>
      )}

      {result && (
        <div
          role="group"
          aria-label={translateLabel(dict, "Difference")}
          className="max-h-[28rem] overflow-auto rounded-xs border border-rule bg-surface font-mono text-[12px] leading-relaxed"
        >
          {result.lines.length === 0 ? (
            <p className="p-4 text-muted">Both sides are empty.</p>
          ) : (
            renderRows(result.lines)
          )}
        </div>
      )}
    </TextWorkbench>
  );
}

function renderRows(lines: ReturnType<typeof diffText>["lines"]) {
  // Long runs of unchanged lines collapse to head + tail with a hidden-count row.
  const rows: { kind: DiffKind | "skip"; text: string; key: string }[] = [];
  const CONTEXT = 2;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.kind !== "same") {
      rows.push({ kind: line.kind, text: line.text, key: `c-${i}` });
      i++;
      continue;
    }
    let end = i;
    while (end < lines.length && lines[end].kind === "same") end++;
    const run = end - i;
    if (run <= CONTEXT * 2 + 1) {
      for (let k = i; k < end; k++) rows.push({ kind: "same", text: lines[k].text, key: `s-${k}` });
    } else {
      for (let k = i; k < i + CONTEXT; k++) rows.push({ kind: "same", text: lines[k].text, key: `s-${k}` });
      rows.push({ kind: "skip", text: `… ${run - CONTEXT * 2} unchanged lines hidden`, key: `k-${i}` });
      for (let k = end - CONTEXT; k < end; k++) rows.push({ kind: "same", text: lines[k].text, key: `s-${k}` });
    }
    i = end;
  }

  return rows.map((row) => (
    <div
      key={row.key}
      className={cx(
        "flex gap-2 border-b border-rule/50 px-3 py-0.5 last:border-b-0",
        row.kind === "added" && "bg-progress/10",
        row.kind === "removed" && "bg-danger/10",
        row.kind === "skip" && "bg-canvas text-muted",
      )}
    >
      <span aria-hidden="true" className="w-3 shrink-0 select-none text-muted">
        {row.kind === "added" ? "+" : row.kind === "removed" ? "−" : row.kind === "skip" ? "···" : " "}
      </span>
      <span className="whitespace-pre-wrap break-words text-ink">
        {row.text || (row.kind === "same" ? "\u00a0" : "")}
      </span>
    </div>
  ));
}