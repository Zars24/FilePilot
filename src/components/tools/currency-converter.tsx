"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict, usePreferences } from "@/components/providers/preferences";
import { Select, Setting } from "@/components/tools/controls";
import { ErrorNote, TextWorkbench } from "@/components/tools/text-workbench";
import { TextField } from "@/components/tools/everyday-shared";
import { CURRENCIES, formatMoney, formatNumber } from "@/features/everyday/format";
import { cachedRates, fetchRates, rateFor, type Rates } from "@/features/everyday/currency";
import type { ToolMeta } from "@/features/registry";

type State =
  | { status: "loading" }
  | { status: "ready"; rates: Rates }
  | { status: "error"; error: "network" | "shape" | "unsupported" };

export function CurrencyConverterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const { locale } = usePreferences();
  const copy = dict.everyday.currency;
  const label = dict.tools[tool.slug];

  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("IDR");
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const hit = cachedRates(from);
    if (hit) {
      setState({ status: "ready", rates: hit });
      return;
    }

    const controller = new AbortController();
    setState({ status: "loading" });
    fetchRates(from, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.ok ? { status: "ready", rates: result.data } : { status: "error", error: result.error });
    });
    return () => controller.abort();
  }, [from, attempt]);

  const swap = useCallback(() => {
    setFrom(to);
    setTo(from);
  }, [from, to]);

  const value = Number(amount.replace(",", "."));
  const valid = Number.isFinite(value) && amount.trim() !== "";

  const rate = state.status === "ready" ? rateFor(from, to, state.rates) : NaN;
  const converted = valid && Number.isFinite(rate) ? value * rate : NaN;

  const options = CURRENCIES.map((code) => ({ value: code, label: code }));

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <TextField
          label={copy.amount}
          value={amount}
          onChange={setAmount}
          className="w-40 font-mono"
          hint={valid ? undefined : copy.invalid}
        />
        <Setting label={copy.from}>
          <Select value={from} onChange={setFrom} options={options} ariaLabel={copy.from} />
        </Setting>
        <div className="pb-1.5">
          <Button tone="secondary" onClick={swap} aria-label={copy.swap}>
            ⇄
          </Button>
        </div>
        <Setting label={copy.to}>
          <Select value={to} onChange={setTo} options={options} ariaLabel={copy.to} />
        </Setting>
      </div>

      {state.status === "loading" && <p className="text-sm text-muted">{copy.loading}</p>}

      {state.status === "error" && (
        <>
          <ErrorNote>{copy.errors[state.error]}</ErrorNote>
          <div>
            <Button tone="secondary" onClick={() => setAttempt((n) => n + 1)}>
              {copy.retry}
            </Button>
          </div>
        </>
      )}

      {state.status === "ready" && (
        <Panel className="flex flex-col gap-1.5 p-4">
          <span className="font-mono text-[11px] text-muted">
            {copy.result}: {valid ? formatMoney(value, from, locale) : "—"} →
          </span>
          <span className="break-all font-mono text-2xl text-ink tabular-nums">
            {Number.isFinite(converted) ? formatMoney(converted, to, locale) : "—"}
          </span>
          <span className="font-mono text-[11px] text-muted">
            {copy.rate}: 1 {from} = {formatNumber(rate, 6)} {to}
          </span>
          <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1 border-t border-rule pt-2 font-mono text-[11px] text-muted">
            <div className="flex gap-1.5">
              <dt>{copy.source}</dt>
              <dd className="text-ink">{state.rates.source}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>{copy.updated}</dt>
              <dd className="text-ink">{state.rates.updated || "—"}</dd>
            </div>
          </dl>
        </Panel>
      )}

      <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.hint}</p>
    </TextWorkbench>
  );
}
