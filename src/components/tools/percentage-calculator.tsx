"use client";

import { useMemo, useState } from "react";
import { Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { Select, Setting } from "@/components/tools/controls";
import { TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import { formatNumber } from "@/features/everyday/format";
import {
  percentChange,
  percentDifference,
  percentOf,
  percentOfWhole,
} from "@/features/everyday/percent";
import type { ToolMeta } from "@/features/registry";

type Mode = "of" | "share" | "change" | "difference";

export function PercentageCalculatorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const copy = dict.everyday.percent;
  const label = dict.tools[tool.slug];

  const [mode, setMode] = useState<Mode>("of");
  const [a, setA] = useState("15");
  const [b, setB] = useState("200");

  const first = Number(a.replace(",", "."));
  const second = Number(b.replace(",", "."));
  const filled = a.trim() !== "" && b.trim() !== "" && Number.isFinite(first) && Number.isFinite(second);

  const outcome = useMemo(() => {
    if (!filled) return null;
    switch (mode) {
      case "of":
        return { value: percentOf(first, second), suffix: "" };
      case "share":
        return { value: percentOfWhole(first, second), suffix: "%" };
      case "change":
        return { value: percentChange(first, second), suffix: "%" };
      default:
        return { value: percentDifference(first, second), suffix: "%" };
    }
  }, [mode, first, second, filled]);

  const labels = copy.modes[mode];

  return (
    <TextWorkbench label={label.title}>
      <Setting label={copy.mode}>
        <Select
          value={mode}
          onChange={(value) => setMode(value as Mode)}
          options={(Object.keys(copy.modes) as Mode[]).map((key) => ({
            value: key,
            label: copy.modes[key].title,
          }))}
          ariaLabel={copy.mode}
        />
      </Setting>

      <div className="flex flex-wrap items-end gap-4">
        <TextField label={labels.a} value={a} onChange={setA} className="w-36 font-mono" />
        <TextField label={labels.b} value={b} onChange={setB} className="w-36 font-mono" />
      </div>

      <Panel className="flex flex-col gap-1 p-4">
        <span className="font-mono text-[11px] text-muted">{copy.result}</span>
        <span className="break-all font-mono text-2xl text-ink tabular-nums">
          {outcome && Number.isFinite(outcome.value)
            ? `${formatNumber(outcome.value, 4)}${outcome.suffix}`
            : "—"}
        </span>
        {outcome && Number.isFinite(outcome.value) && (
          <span className="text-xs text-muted">
            {labels.result
              .replace("{a}", formatNumber(first, 4))
              .replace("{b}", formatNumber(second, 4))
              .replace("{value}", `${formatNumber(outcome.value, 4)}${outcome.suffix}`)}
          </span>
        )}
      </Panel>

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
