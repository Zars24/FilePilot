"use client";

import { useMemo, useState } from "react";
import { Panel } from "@/components/ui/primitives";
import { useDict, usePreferences } from "@/components/providers/preferences";
import { StatGrid, TextWorkbench } from "@/components/tools/text-workbench";
import { TextField, useTodayDate } from "@/components/tools/everyday-shared";
import { diffYmd, formatDate, nextBirthday, parseYmd } from "@/features/everyday/dates";
import type { ToolMeta } from "@/features/registry";

export function AgeCalculatorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const { locale } = usePreferences();
  const copy = dict.everyday.age;
  const label = dict.tools[tool.slug];

  const [birth, setBirth] = useState("1995-06-15");
  const [reference, setReference] = useTodayDate();

  const birthYmd = useMemo(() => parseYmd(birth), [birth]);
  const refYmd = useMemo(() => parseYmd(reference), [reference]);

  const error = !birthYmd
    ? copy.invalidBirth
    : reference !== "" && !refYmd
      ? copy.invalidReference
      : null;
  const age = birthYmd && refYmd ? diffYmd(birthYmd, refYmd) : null;
  const future = birthYmd && refYmd && !age;
  const birthday = birthYmd && refYmd ? nextBirthday(birthYmd, refYmd) : null;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <TextField
          label={copy.birth}
          type="date"
          value={birth}
          onChange={setBirth}
          className="w-44"
          hint={error && !birthYmd ? copy.invalidBirth : undefined}
        />
        <TextField
          label={copy.reference}
          type="date"
          value={reference}
          onChange={setReference}
          className="w-44"
          hint={error && birthYmd ? copy.invalidReference : undefined}
        />
      </div>

      {future && (
        <Panel className="border-l-2 border-l-danger p-3">
          <p role="alert" className="text-sm text-danger-text">
            {copy.future}
          </p>
        </Panel>
      )}

      {age && (
        <>
          <StatGrid
            items={[
              { label: copy.years, value: age.years },
              { label: copy.months, value: age.months },
              { label: copy.days, value: age.days },
              { label: copy.totalDays, value: age.totalDays.toLocaleString(locale === "id" ? "id-ID" : "en-US") },
            ]}
          />

          {birthday && (
            <Panel className="flex flex-col gap-1 p-4">
              <span className="font-mono text-meta text-muted">{copy.nextBirthday}</span>
              <span className="font-display text-lg font-semibold text-ink">
                {formatDate(birthday.date, locale)}
              </span>
              <span className="text-xs text-muted">
                {birthday.daysAway === 0
                  ? copy.today
                  : copy.inDays.replace("{n}", String(birthday.daysAway))}{" "}
                · {copy.turning.replace("{n}", String(birthday.turning))}
                {birthday.clamped ? ` · ${copy.leapNote}` : ""}
              </span>
            </Panel>
          )}
        </>
      )}

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
