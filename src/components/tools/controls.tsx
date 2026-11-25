"use client";

import type { ReactNode } from "react";
import { Field } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";

// Small shared settings controls so the 15 V2 tools stay visually consistent
// without repeating Tailwind recipes in every file. Labels are translated by
// their English source string, so tool files keep their readable prop values.

export function Setting({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const dict = useDict();
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{translateLabel(dict, label)}</span>
      {children}
      {hint && <span className="text-xs leading-relaxed text-muted">{translateLabel(dict, hint)}</span>}
    </label>
  );
}

export function Select({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  ariaLabel?: string;
}) {
  const dict = useDict();
  return (
    <select
      aria-label={ariaLabel ? translateLabel(dict, ariaLabel) : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 rounded-xs border border-rule bg-surface px-2.5 py-1.5 text-sm text-ink transition-colors duration-[var(--duration-fast)] hover:border-ink/30 focus:border-accent-text sm:min-h-9"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {translateLabel(dict, o.label)}
        </option>
      ))}
    </select>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  const dict = useDict();
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">
        {translateLabel(dict, label)}: <span className="font-mono text-xs text-muted tabular-nums">{value}{suffix}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full max-w-56"
      />
    </label>
  );
}

export function NumberInput({
  label,
  value,
  min,
  max,
  onChange,
  className = "w-24",
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  className?: string;
}) {
  const dict = useDict();
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{translateLabel(dict, label)}</span>
      <Field
        type="number"
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(Number(e.target.value))}
        className={className}
      />
    </label>
  );
}

export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const dict = useDict();
  const shown = translateLabel(dict, label);
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{shown}</span>
      <span className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={shown}
          className="size-11 cursor-pointer rounded-xs border border-rule bg-surface sm:size-9"
        />
        <Field
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-24 font-mono text-xs"
        />
      </span>
    </label>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const dict = useDict();
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-ink sm:min-h-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded-xs border border-rule accent-[var(--accent)]"
      />
      {translateLabel(dict, label)}
    </label>
  );
}

export const OUTPUT_FORMATS = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPG" },
  { value: "image/webp", label: "WebP" },
] as const;

export function extensionFor(mime: string): string {
  return mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
}

export function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}
