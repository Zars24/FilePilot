"use client";

import { useCallback, useState } from "react";
import { Button, Panel, cx } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { Checkbox, baseName } from "@/components/tools/controls";
import { downloadBlob } from "@/components/files/result-panel";
import { LIMITS } from "@/lib/files/validate";
import { diffText, diffToUnified, type DiffLine } from "@/features/doc/text-diff";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";

type Side = { name: string; text: string };

export function TextComparisonTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [left, setLeft] = useState<Side | null>(null);
  const [right, setRight] = useState<Side | null>(null);
  const [diff, setDiff] = useState<{ lines: DiffLine[]; added: number; removed: number; unchanged: number } | null>(null);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = dict.tools[tool.slug].title;

  const read = useCallback(async (file: File): Promise<Side | null> => {
    if (file.size > LIMITS.textBytes) {
      setError(dict.tool.tooLarge(file.name, Math.round(LIMITS.textBytes / 1024 / 1024)));
      return null;
    }
    return { name: file.name, text: await file.text() };
  }, [dict]);

  const load = useCallback(
    async (files: File[]) => {
      const sides = await Promise.all(files.map(read));
      const valid = sides.filter((s): s is Side => s !== null);
      if (valid.length < 2) {
        setError(translateLabel(dict, "Select two text files to compare."));
        return;
      }
      setError(null);
      setLeft(valid[0]);
      setRight(valid[1]);
      setDiff(null);
    },
    [read, dict],
  );

  const compare = () => {
    if (!left || !right) return;
    const normalize = (text: string) => (ignoreCase ? text.toLowerCase() : text);
    const result = diffText(normalize(left.text), normalize(right.text));
    setDiff({ lines: result.lines, ...result.stats });
  };

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={title}>
      {(!left || !right) && (
        <>
          <Dropzone accept={["text/plain", "text/markdown"]} multiple onFiles={(f) => void load(f)} />
          {error && (
            <Panel className="border-l-2 border-l-danger p-4">
              <p role="alert" className="text-sm text-danger-text">{error}</p>
            </Panel>
          )}
        </>
      )}

      {left && right && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1 font-mono text-meta text-muted">
              <span>− {left.name}</span>
              <span>+ {right.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Checkbox label="Ignore letter case" checked={ignoreCase} onChange={setIgnoreCase} />
              <Button tone="primary" onClick={compare}>
                {translateLabel(dict, "Compare")}
              </Button>
              <Button tone="quiet" onClick={() => { setLeft(null); setRight(null); setDiff(null); }}>
                {dict.tool.clear}
              </Button>
            </div>
          </div>

          {diff && (
            <>
              <div className="flex flex-wrap gap-4 font-mono text-meta text-muted">
                <span className="text-accent-text">+{diff.added} {translateLabel(dict, "added")}</span>
                <span className="text-danger-text">−{diff.removed} {translateLabel(dict, "removed")}</span>
                <span>{diff.unchanged} {translateLabel(dict, "unchanged")}</span>
              </div>

              <div className="max-h-[60vh] overflow-auto rounded-xs border border-rule font-mono text-xs">
                {diff.lines.map((line, i) => (
                  <div
                    key={i}
                    className={cx(
                      "flex gap-3 border-b border-rule/60 px-3 py-1 last:border-b-0",
                      line.kind === "added" && "bg-progress/10",
                      line.kind === "removed" && "bg-danger/10",                    )}
                  >
                    <span aria-hidden="true" className="w-3 shrink-0 text-muted">
                      {line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " "}
                    </span>
                    <span className="whitespace-pre-wrap break-words text-ink">
                      {line.words
                        ? line.words.map((word, k) => (
                            <span
                              key={k}
                              className={
                                word.kind === "same"
                                  ? undefined
                                  : word.kind === "added"
                                    ? "bg-progress/30"
                                    : "bg-danger/30 line-through"
                              }
                            >
                              {word.text}
                            </span>
                          ))
                        : line.text || "\u00a0"}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <Button
                  tone="secondary"
                  onClick={() =>
                    downloadBlob(
                      new Blob([diffToUnified(diff.lines, left.name, right.name)], {
                        type: "text/plain;charset=utf-8",
                      }),
                      `${baseName(right.name)}-diff.txt`,
                    )
                  }
                >
                  {translateLabel(dict, "Download diff as .txt")}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}