"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Button, Panel, cx } from "@/components/ui/primitives";
import { downloadBlob } from "@/components/files/result-panel";

// Shared building blocks for the text and developer tools. These tools all work
// on pasted or typed text, so they share one layout: an input field, an optional
// settings row, an output field with copy + download, and an error note.

export function TextWorkbench({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="region" aria-label={label} className={cx("flex flex-col gap-5", className)}>
      {children}
    </div>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 10,
  mono = true,
  readOnly = false,
  invalid = false,
  onDropText,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  rows?: number;
  mono?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  onDropText?: (text: string) => void;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <textarea
        value={value}
        readOnly={readOnly}
        rows={rows}
        spellCheck={false}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange?.(e.target.value)}
        onDragOver={
          onDropText
            ? (e) => {
                e.preventDefault();
                setDragging(true);
              }
            : undefined
        }
        onDragLeave={() => setDragging(false)}
        onDrop={
          onDropText
            ? async (e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file) onDropText(await file.text());
              }
            : undefined
        }
        className={cx(
          "w-full resize-y rounded-[2px] border bg-surface px-3 py-2 text-sm text-ink",
          "placeholder:text-muted transition-[border-color,box-shadow] duration-[120ms]",
          "focus:border-accent-text focus:shadow-[0_0_0_3px_var(--accent-wash)]",
          mono && "font-mono text-[13px] leading-relaxed",
          invalid ? "border-danger" : dragging ? "border-accent-text" : "border-rule",
          readOnly && "bg-canvas",
        )}
      />
    </label>
  );
}

export function CopyButton({ value, label = "Copy", disabled }: { value: string; label?: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");

  const copy = useCallback(async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1500);
  }, [value]);

  return (
    <Button tone="secondary" onClick={copy} disabled={disabled || !value} aria-live="polite">
      {state === "done" ? "Copied" : state === "failed" ? "Copy failed" : label}
    </Button>
  );
}

export function DownloadButton({
  content,
  filename,
  mime = "text/plain;charset=utf-8",
  label = "Download",
  disabled,
}: {
  content: string;
  filename: string;
  mime?: string;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      tone="secondary"
      disabled={disabled || !content}
      onClick={() => downloadBlob(new Blob([content], { type: mime }), filename)}
    >
      {label}
    </Button>
  );
}

export function OutputArea({
  label = "Result",
  value,
  filename,
  mime,
  rows = 12,
  actions,
}: {
  label?: string;
  value: string;
  filename?: string;
  mime?: string;
  rows?: number;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <TextArea label={label} value={value} readOnly rows={rows} />
      <div className="flex flex-wrap gap-2">
        <CopyButton value={value} />
        {filename && <DownloadButton content={value} filename={filename} mime={mime} />}
        {actions}
      </div>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <Panel className="flex items-start gap-2.5 border-l-2 border-l-danger bg-danger/5 p-3">
      <svg viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v4M8 11h.01" />
      </svg>
      <p role="alert" className="break-words text-sm text-danger">
        {children}
      </p>
    </Panel>
  );
}

export function StatGrid({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1 bg-surface px-3.5 py-3">
          <dt className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{item.label}</dt>
          <dd className="break-all font-mono text-lg leading-tight text-ink tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Load a .txt/.md/.json file into an input; hidden native picker, no dropzone. */
export function LoadTextButton({ onText, label = "Load text file" }: { onText: (text: string) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        aria-label={label}
        accept=".txt,.md,.json,.csv,text/*,application/json"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) onText(await file.text());
          e.target.value = "";
        }}
      />
      <Button tone="quiet" onClick={() => ref.current?.click()}>
        {label}
      </Button>
    </>
  );
}

/** A labelled row for tool settings, without the vertical stack of `Setting`. */
export function OptionRow({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <Panel className="flex flex-wrap items-end gap-4 bg-canvas/50 p-3.5">
      {title && (
        <span className="pb-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{title}</span>
      )}
      {children}
    </Panel>
  );
}