"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Panel, cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import {
  analyzePattern,
  highlightRanges,
  type RegexFlags,
  type RegexMatch,
} from "@/features/data/regex";
import { REGEX_BUDGET_MS, REGEX_MATCH_LIMIT, type RegexRequest, type RegexResponse } from "@/features/data/regex-worker";
import { Checkbox } from "@/components/tools/controls";
import { ErrorNote, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const MAX_INPUT = 200_000;
const SAMPLE = "Contact ada@example.com or grace@navy.mil.\nEmails: alan@bletchley.uk";

export function RegexTesterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [pattern, setPattern] = useState("[\\w.+-]+@[\\w-]+\\.[\\w.]+");
  const [flags, setFlags] = useState<RegexFlags>({ g: true, i: false, m: false, s: false, u: false, y: false });
  const [input, setInput] = useState(SAMPLE);
  const [matches, setMatches] = useState<RegexMatch[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const risks = useMemo(() => analyzePattern(pattern), [pattern]);
  const blocked = risks.some((risk) => risk.level === "high");
  const tooLong = input.length > MAX_INPUT;

  const stop = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const run = useCallback(() => {
    stop();
    setError(null);

    setMatches([]);
    setTruncated(false);

    if (blocked) {
      setError("This pattern is blocked: it can backtrack exponentially and freeze the browser even off the main thread.");
      return;
    }
    if (tooLong) {
      setError(`Sample text is limited to ${MAX_INPUT.toLocaleString("en-US")} characters.`);
      return;
    }

    const request: RegexRequest = { pattern, flags, input, limit: REGEX_MATCH_LIMIT };
    let worker: Worker;
    try {
      worker = new Worker(new URL("./regex.worker.ts", import.meta.url));
    } catch {
      setError("Your browser blocked the background worker, so the pattern was not run.");
      return;
    }
    workerRef.current = worker;

    const timer = setTimeout(() => {
      worker.terminate();
      workerRef.current = null;

      setError(`The pattern did not finish within ${REGEX_BUDGET_MS} ms and was stopped. Simplify it to avoid catastrophic backtracking.`);
    }, REGEX_BUDGET_MS);

    worker.onmessage = (event: MessageEvent<RegexResponse>) => {
      clearTimeout(timer);
      worker.terminate();
      workerRef.current = null;
      const response = event.data;
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setMatches(response.matches);
      setTruncated(response.truncated);
    };
    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      workerRef.current = null;
      setError("The pattern could not be run in the background worker.");
    };
    worker.postMessage(request);
  }, [blocked, flags, input, pattern, stop, tooLong]);

  // Debounce: a fresh worker per keystroke is wasteful, and the pattern only
  // needs to run once typing pauses.
  useEffect(() => {
    if (!pattern || blocked || tooLong) return;
    const timer = setTimeout(run, 150);
    return () => clearTimeout(timer);
  }, [pattern, flags, input, blocked, tooLong, run]);

  const segments = useMemo(() => (matches.length > 0 ? highlightRanges(input, matches) : []), [input, matches]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Pattern")}</span>
          <div className="flex items-center gap-1 rounded-xs border border-rule bg-surface px-3 py-2 font-mono text-sm">
            <span className="text-muted">/</span>
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              spellCheck={false}
              aria-label={translateLabel(dict, "Regular expression")}
              className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
              placeholder="\\bword\\b"
            />
            <span className="text-muted">/</span>
            <span className="font-mono text-xs text-accent-text">{flagText(flags) || "—"}</span>
          </div>
        </label>

        <div className="flex flex-wrap gap-3">
          {(["g", "i", "m", "s", "u", "y"] as const).map((flag) => (
            <Checkbox
              key={flag}
              label={FLAG_LABELS[flag]}
              checked={flags[flag]}
              onChange={(checked) => setFlags((f) => ({ ...f, [flag]: checked }))}
            />
          ))}
          <Button tone="primary" onClick={run} disabled={blocked}>
            {translateLabel(dict, "Test pattern")}
          </Button>
        </div>
      </div>

      {risks.length > 0 && (
        <Panel className={cx("border-l-2 p-3", blocked ? "border-l-danger" : "border-l-accent")}>
          <ul className="flex flex-col gap-1.5">
            {risks.map((risk, i) => (
              <li key={i} className={cx("text-sm", risk.level === "high" ? "text-danger-text" : "text-muted")}>
                <strong className="font-mono text-meta uppercase">{risk.level}</strong> — {risk.message}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      <TextArea label="Sample text" value={input} onChange={setInput} rows={8} invalid={tooLong} />

      {segments.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-mono text-meta text-muted">Highlighted matches</h2>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xs border border-rule bg-canvas p-3 font-mono text-[12px] leading-relaxed text-ink">
            {segments.map((segment, i) =>
              segment.hit ? (
                <mark key={i} className="rounded-xs bg-accent/40 text-ink">
                  {segment.text}
                </mark>
              ) : (
                <span key={i}>{segment.text}</span>
              ),
            )}
          </pre>
        </div>
      )}

      {matches.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-mono text-meta text-muted">
            {matches.length.toLocaleString("en-US")} match{matches.length === 1 ? "" : "es"}
            {truncated ? ` (stopped at ${REGEX_MATCH_LIMIT.toLocaleString("en-US")})` : ""}
          </h2>
          <div className="max-h-96 overflow-auto rounded-xs border border-rule">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0">
                <tr>
                  <th className="border-b border-rule bg-canvas px-2 py-1.5 text-left font-mono text-meta text-muted">#</th>
                  <th className="border-b border-rule bg-canvas px-2 py-1.5 text-left font-mono text-meta text-muted">Index</th>
                  <th className="border-b border-rule bg-canvas px-2 py-1.5 text-left font-mono text-meta text-muted">Match</th>
                  <th className="border-b border-rule bg-canvas px-2 py-1.5 text-left font-mono text-meta text-muted">Groups</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((match, i) => (
                  <tr key={i} className="odd:bg-surface even:bg-canvas">
                    <td className="border-b border-rule px-2 py-1 text-right font-mono text-xs text-muted tabular-nums">{i + 1}</td>
                    <td className="border-b border-rule px-2 py-1 font-mono text-xs text-muted tabular-nums">{match.index}</td>
                    <td className="break-all border-b border-rule px-2 py-1 font-mono text-xs text-ink">{match.text || "(empty)"}</td>
                    <td className="border-b border-rule px-2 py-1 font-mono text-xs text-ink">
                      {match.groups.length === 0
                        ? "—"
                        : match.groups.map((group, k) => (
                            <span key={k} className="mr-2 inline-block">
                              <span className="text-muted">${k + 1}=</span>
                              {group.value === undefined ? "undefined" : group.value || "(empty)"}
                            </span>
                          ))}
                      {Object.entries(match.named).map(([name, value]) => (
                        <span key={name} className="mr-2 inline-block">
                          <span className="text-muted">&lt;{name}&gt;=</span>
                          {value ?? "undefined"}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-muted">
        Patterns run in a background worker with a {REGEX_BUDGET_MS} ms budget. Inputs are capped at{" "}
        {MAX_INPUT.toLocaleString("en-US")} characters, and patterns that can backtrack exponentially
        (like <code className="font-mono">(a+)+</code>) are refused.
      </p>
    </TextWorkbench>
  );
}

const FLAG_LABELS: Record<keyof RegexFlags, string> = {
  g: "g — all matches",
  i: "i — ignore case",
  m: "m — multiline",
  s: "s — dot matches newline",
  u: "u — unicode",
  y: "y — sticky",
};

function flagText(flags: RegexFlags): string {
  return (["g", "i", "m", "s", "u", "y"] as const)
    .filter((flag) => flags[flag])
    .join("");
}
