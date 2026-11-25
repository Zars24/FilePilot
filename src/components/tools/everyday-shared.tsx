"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Field } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { downloadBlob } from "@/components/files/result-panel";
import { blocksToPdf, isWinAnsiSafe } from "@/features/doc/pdf-flow";
import { plainText, type DocBlock } from "@/features/doc/model";
import { blocksToPreviewHtml, printDocument } from "@/features/everyday/html";
import { todayInput } from "@/features/everyday/dates";
import { ErrorNote } from "@/components/tools/text-workbench";
import { translateLabel } from "@/lib/i18n/label";

// Shared pieces for the everyday tools: a labelled text field (the existing
// controls cover numbers, selects and colours), a "today" default that survives
// static prerender, and the preview/print/PDF trio used by the builders.

/**
 * Today's local date as a form value. Starts empty and fills after mount: the
 * page is prerendered at build time, so a build-time date would always mismatch
 * on hydration.
 */
export function useTodayDate(): [string, (value: string) => void] {
  const [value, setValue] = useState("");
  useEffect(() => setValue(todayInput()), []);
  return [value, setValue];
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  hint,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "time" | "email" | "tel" | "url";
  placeholder?: string;
  hint?: string;
  className?: string;
}) {
  const dict = useDict();
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{translateLabel(dict, label)}</span>
      <Field
        type={type}
        value={value}
        placeholder={placeholder && translateLabel(dict, placeholder)}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
      {hint && <span className="text-xs text-muted">{translateLabel(dict, hint)}</span>}
    </label>
  );
}

/** Live document preview. Always paper-coloured, like the printed page. */
export function DocumentPreview({ blocks }: { blocks: DocBlock[] }) {
  const html = useMemo(() => blocksToPreviewHtml(blocks), [blocks]);
  return (
    <div className="overflow-hidden rounded-card border border-rule bg-[#fbf9f4] shadow-raised">
      {/* Content is escaped inside blocksToPreviewHtml; only the wrapper tags are ours. */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

export function DocumentActions({
  blocks,
  filename,
  title,
  children,
}: {
  blocks: DocBlock[];
  filename: string;
  title: string;
  children?: ReactNode;
}) {
  const dict = useDict();
  const copy = dict.everyday;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lossy = useMemo(() => !isWinAnsiSafe(plainText(blocks)), [blocks]);

  const downloadPdf = async () => {
    setBusy(true);
    setError("");
    try {
      const bytes = await blocksToPdf(blocks, { family: "helvetica", baseSize: 10.5, title });
      downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" }), filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.states.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border-t border-rule pt-5">
      <div className="flex flex-wrap gap-2.5">
        <Button tone="primary" className="min-h-11 px-4" onClick={() => printDocument(title, blocks)}>
          {copy.print}
        </Button>
        <Button tone="secondary" className="min-h-11" disabled={busy} onClick={() => void downloadPdf()}>
          {busy ? dict.states.loading : copy.downloadPdf}
        </Button>
        {children}
      </div>
      {lossy && <p className="max-w-[70ch] text-xs leading-relaxed text-muted">{copy.pdfLatinOnly}</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
