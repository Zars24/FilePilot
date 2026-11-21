"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict, usePreferences } from "@/components/providers/preferences";
import { Select, Setting } from "@/components/tools/controls";
import { ErrorNote, TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import {
  formatInZone,
  nowInZone,
  offsetLabel,
  offsetMinutes,
  zoneList,
  zonedTimeToInstant,
} from "@/features/everyday/timezone";
import type { ToolMeta } from "@/features/registry";

export function TimeZoneConverterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const { locale } = usePreferences();
  const copy = dict.everyday.timezone;
  const label = dict.tools[tool.slug];

  // The zone list and "now" are read after mount: the page is prerendered at
  // build time, so anything time- or host-dependent would break hydration.
  const [zones, setZones] = useState<string[]>([]);
  const [source, setSource] = useState("UTC");
  const [target, setTarget] = useState("Asia/Jakarta");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  useEffect(() => {
    const list = zoneList();
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zone = list.includes(local) ? local : "UTC";
    const now = nowInZone(zone);
    setZones(list);
    setSource(zone);
    setDate(now.date);
    setTime(now.time);
  }, []);

  const zoneOptions = useMemo(() => zones.map((zone) => ({ value: zone, label: zone })), [zones]);
  const ready = date !== "" && time !== "";

  const parsed = ready ? zonedTimeToInstant(date, time, source) : null;
  const instant = parsed?.instant ?? null;
  const invalid = ready && (!parsed || !parsed.valid);

  const resetToNow = () => {
    const now = nowInZone(source);
    setDate(now.date);
    setTime(now.time);
  };

  const swap = () => {
    setSource(target);
    setTarget(source);
    const now = nowInZone(target);
    setDate(now.date);
    setTime(now.time);
  };

  const zoneDelta = instant ? offsetMinutes(instant, target) - offsetMinutes(instant, source) : 0;
  const deltaText = `${Math.floor(Math.abs(zoneDelta) / 60)}h ${Math.abs(zoneDelta) % 60}m`;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <TextField label={copy.date} type="date" value={date} onChange={setDate} className="w-44" />
        <TextField label={copy.time} type="time" value={time} onChange={setTime} className="w-32" />
        <div className="pb-1.5">
          <Button tone="quiet" onClick={resetToNow}>
            {copy.now}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <Setting label={copy.from}>
          <Select value={source} onChange={setSource} options={zoneOptions} ariaLabel={copy.from} />
        </Setting>
        <div className="flex justify-center sm:pb-2">
          <Button tone="secondary" onClick={swap} aria-label={copy.swap}>
            ⇄
          </Button>
        </div>
        <Setting label={copy.to}>
          <Select value={target} onChange={setTarget} options={zoneOptions} ariaLabel={copy.to} />
        </Setting>
      </div>

      {invalid && <ErrorNote>{copy.invalid}</ErrorNote>}

      {instant && !invalid && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Panel className="flex flex-col gap-1 p-4">
            <span className="font-mono text-[11px] text-muted">{source}</span>
            <span className="font-mono text-lg text-ink">{formatInZone(instant, source, locale)}</span>
            <span className="font-mono text-[11px] text-muted">{offsetLabel(offsetMinutes(instant, source))}</span>
          </Panel>
          <Panel className="flex flex-col gap-1 border-l-2 border-l-accent p-4">
            <span className="font-mono text-[11px] text-muted">{target}</span>
            <span className="font-mono text-lg text-ink">{formatInZone(instant, target, locale)}</span>
            <span className="font-mono text-[11px] text-muted">{offsetLabel(offsetMinutes(instant, target))}</span>
          </Panel>
        </div>
      )}

      {instant && !invalid && (
        <p className="text-xs text-muted">
          {copy.difference}: <span className="font-mono text-ink">{deltaText}</span>{" "}
          {zoneDelta >= 0 ? copy.ahead : copy.behind} {source}
        </p>
      )}

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
