"use client";

import { useMemo, useState } from "react";
import { Panel } from "@/components/ui/primitives";
import { useDict, usePreferences } from "@/components/providers/preferences";
import { NumberInput, Select, Setting } from "@/components/tools/controls";
import { TextWorkbench } from "@/components/tools/text-workbench";
import { TextField, useTodayDate } from "@/components/tools/everyday-shared";
import { addDays, addMonths, addYears, diffDays, diffYmd, formatDate, parseYmd, workingDays } from "@/features/everyday/dates";
import type { ToolMeta } from "@/features/registry";

type Mode = "add" | "diff";
type Unit = "days" | "weeks" | "months" | "years";

export function DateCalculatorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const { locale } = usePreferences();
  const copy = dict.everyday.date;
  const label = dict.tools[tool.slug];

  const [mode, setMode] = useState<Mode>("add");
  const [start, setStart] = useTodayDate();
  const [end, setEnd] = useTodayDate();
  const [amount, setAmount] = useState(30);
  const [unit, setUnit] = useState<Unit>("days");
  const [sign, setSign] = useState<"add" | "subtract">("add");

  const startYmd = useMemo(() => parseYmd(start), [start]);
  const endYmd = useMemo(() => parseYmd(end), [end]);

  const added = useMemo(() => {
    if (mode !== "add" || !startYmd) return null;
    const n = Number.isFinite(amount) ? Math.trunc(amount) : 0;
    const signed = sign === "add" ? n : -n;
    if (unit === "weeks") return addDays(startYmd, signed * 7);
    if (unit === "months") return addMonths(startYmd, signed);
    if (unit === "years") return addYears(startYmd, signed);
    return addDays(startYmd, signed);
  }, [mode, startYmd, amount, unit, sign]);

  const diff = useMemo(() => {
    if (mode !== "diff" || !startYmd || !endYmd) return null;
    return diffYmd(startYmd, endYmd);
  }, [mode, startYmd, endYmd]);

  const reversed = mode === "diff" && startYmd && endYmd && diffDays(startYmd, endYmd) < 0;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <Setting label={copy.mode}>
          <Select
            value={mode}
            onChange={(value) => setMode(value as Mode)}
            options={[
              { value: "add", label: copy.addMode },
              { value: "diff", label: copy.diffMode },
            ]}
            ariaLabel={copy.mode}
          />
        </Setting>
        <TextField label={copy.start} type="date" value={start} onChange={setStart} className="w-44" />
        {mode === "diff" && <TextField label={copy.end} type="date" value={end} onChange={setEnd} className="w-44" />}
      </div>

      {mode === "add" && (
        <div className="flex flex-wrap items-end gap-4">
          <Setting label={copy.direction}>
            <Select
              value={sign}
              onChange={(value) => setSign(value as "add" | "subtract")}
              options={[
                { value: "add", label: copy.addLabel },
                { value: "subtract", label: copy.subtractLabel },
              ]}
              ariaLabel={copy.direction}
            />
          </Setting>
          <NumberInput label={copy.amount} value={amount} min={0} onChange={setAmount} />
          <Setting label={copy.unit}>
            <Select
              value={unit}
              onChange={(value) => setUnit(value as Unit)}
              options={[
                { value: "days", label: copy.units.days },
                { value: "weeks", label: copy.units.weeks },
                { value: "months", label: copy.units.months },
                { value: "years", label: copy.units.years },
              ]}
              ariaLabel={copy.unit}
            />
          </Setting>
        </div>
      )}

      {start !== "" && !startYmd && <p className="text-sm text-danger-text">{copy.invalid}</p>}

      {added && (
        <Panel className="flex flex-col gap-1 p-4">
          <span className="font-mono text-meta text-muted">{copy.result}</span>
          <span className="font-display text-lg font-semibold text-ink">{formatDate(added, locale)}</span>
          <span className="font-mono text-xs text-muted">{`${added.y}-${String(added.m).padStart(2, "0")}-${String(added.d).padStart(2, "0")}`}</span>
        </Panel>
      )}

      {reversed && <p className="text-sm text-danger-text">{copy.reversed}</p>}

      {diff && (
        <>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xs border border-rule bg-rule sm:grid-cols-4">
            {[
              { label: copy.years, value: diff.years },
              { label: copy.months, value: diff.months },
              { label: copy.days, value: diff.days },
              { label: copy.totalDays, value: diff.totalDays },
            ].map((item) => (
              <div key={item.label} className="flex flex-col gap-0.5 bg-surface px-3 py-2">
                <span className="font-mono text-meta text-muted">{item.label}</span>
                <span className="font-mono text-lg text-ink tabular-nums">{item.value}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">
            {copy.workingDays}: <span className="font-mono text-ink">{workingDays(startYmd!, endYmd!)}</span>
            {" · "}
            {copy.calendarDays}: <span className="font-mono text-ink">{Math.abs(diff.totalDays) + 1}</span>
          </p>
        </>
      )}

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
