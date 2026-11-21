"use client";

import { useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { Select, Setting } from "@/components/tools/controls";
import { TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import { formatNumber } from "@/features/everyday/format";
import { UNIT_CATEGORIES, convert, unitsOf, type UnitCategory } from "@/features/everyday/units";
import type { ToolMeta } from "@/features/registry";

// Default pair per category, so switching category lands on something sensible.
const DEFAULT_PAIR: Record<UnitCategory, [string, string]> = {
  length: ["m", "ft"],
  weight: ["kg", "lb"],
  temperature: ["c", "f"],
  area: ["m2", "ft2"],
  volume: ["l", "gal"],
  speed: ["kmh", "mph"],
  time: ["h", "min"],
  digital: ["mb", "mib"],
};

export function UnitConverterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const copy = dict.everyday.units;
  const label = dict.tools[tool.slug];
  const [category, setCategory] = useState<UnitCategory>("length");
  const [from, setFrom] = useState("m");
  const [to, setTo] = useState("ft");
  const [raw, setRaw] = useState("1");

  const units = unitsOf(category);
  const options = units.map((unit) => ({ value: unit.id, label: unit.label }));

  const value = Number(raw.replace(",", "."));
  const valid = raw.trim() !== "" && Number.isFinite(value);
  const converted = useMemo(
    () => (valid ? convert(value, category, from, to) : NaN),
    [valid, value, category, from, to],
  );

  const changeCategory = (next: UnitCategory) => {
    setCategory(next);
    const [a, b] = DEFAULT_PAIR[next];
    setFrom(a);
    setTo(b);
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <Setting label={copy.category}>
          <Select
            value={category}
            onChange={(next) => changeCategory(next as UnitCategory)}
            options={UNIT_CATEGORIES.map((c) => ({ value: c.id, label: copy.categories[c.id] }))}
            ariaLabel={copy.category}
          />
        </Setting>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div className="flex flex-col gap-4">
          <TextField
            label={copy.value}
            value={raw}
            onChange={setRaw}
            className="font-mono"
            hint={valid ? undefined : copy.invalid}
          />
          <Setting label={copy.from}>
            <Select value={from} onChange={setFrom} options={options} ariaLabel={copy.from} />
          </Setting>
        </div>

        <div className="flex justify-center sm:pb-2">
          <Button tone="secondary" onClick={swap} aria-label={copy.swap}>
            ⇄ {copy.swap}
          </Button>
        </div>

        <Setting label={copy.to}>
          <Select value={to} onChange={setTo} options={options} ariaLabel={copy.to} />
        </Setting>
      </div>

      <Panel className="flex flex-col gap-1 p-4">
        <span className="font-mono text-[11px] text-muted">{copy.result}</span>
        <span className="break-all font-mono text-2xl text-ink tabular-nums">
          {Number.isFinite(converted) ? formatNumber(converted, 8) : "—"}
        </span>
        {Number.isFinite(converted) && (
          <span className="text-xs text-muted">
            {formatNumber(value, 8)} {units.find((u) => u.id === from)?.label} ={" "}
            {formatNumber(converted, 8)} {units.find((u) => u.id === to)?.label}
          </span>
        )}
      </Panel>

      <p className="text-xs text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
