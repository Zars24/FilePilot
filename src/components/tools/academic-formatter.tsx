"use client";

import { useCallback, useMemo, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { downloadBlob } from "@/components/files/result-panel";
import { Checkbox, NumberInput, Select, Setting, baseName } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { readZip, writeZip } from "@/features/doc/ooxml";
import {
  analyzeDocument,
  formatDocument,
  type AcademicSettings,
  type FormatReport,
  type PreviewBlock,
} from "@/features/doc/academic-format";
import { cloneSettings, presetOptions, presets, type PresetId } from "@/features/doc/presets";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";

const ALIGN = [
  { value: "both", label: "Justified" },
  { value: "left", label: "Left" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right" },
];

const FONTS = [
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Arial", label: "Arial" },
  { value: "Calibri", label: "Calibri" },
  { value: "Cambria", label: "Cambria" },
  { value: "Bookman Old Style", label: "Bookman Old Style" },
];

const SPACING = [
  { value: "1", label: "Single (1.0)" },
  { value: "1.15", label: "1.15" },
  { value: "1.5", label: "1.5 lines" },
  { value: "2", label: "Double (2.0)" },
];

const PAGE_NUMBERS = [
  { value: "bottom-center", label: "Bottom centre" },
  { value: "bottom-right", label: "Bottom right" },
  { value: "top-right", label: "Top right" },
];

type Loaded = { file: File; parts: Map<string, Uint8Array>; before: PreviewBlock[]; beforeReport: FormatReport };

export function AcademicFormatterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const title = dict.tools[tool.slug].title;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [preset, setPreset] = useState<PresetId>("skripsi");
  const [settings, setSettings] = useState<AcademicSettings>(() => cloneSettings(presets.skripsi.settings));
  const [result, setResult] = useState<{ after: PreviewBlock[]; report: FormatReport; blob: Blob; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = useCallback((change: Partial<AcademicSettings>) => {
    setSettings((prev) => ({ ...prev, ...change }));
    setResult(null);
  }, []);

  const patchHeading = useCallback(
    (index: 0 | 1 | 2, change: Partial<AcademicSettings["headings"][number]>) => {
      setSettings((prev) => {
        const headings = prev.headings.map((h, i) => (i === index ? { ...h, ...change } : h)) as AcademicSettings["headings"];
        return { ...prev, headings };
      });
      setResult(null);
    },
    [],
  );

  const choosePreset = (id: string) => {
    const key = id as PresetId;
    setPreset(key);
    setSettings(cloneSettings(presets[key].settings));
    setResult(null);
  };

  const onFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    if (file.size > LIMITS.docBytes) {
      setError(dict.tool.tooLarge(file.name, Math.round(LIMITS.docBytes / 1024 / 1024)));
      return;
    }
    try {
      const parts = readZip(await file.arrayBuffer());
      const analysis = analyzeDocument(parts);
      setLoaded({ file, parts, before: analysis.preview, beforeReport: analysis.report });
      setResult(null);
      setError(null);
    } catch (err) {
      setLoaded(null);
      setError(err instanceof Error ? err.message : dict.states.error);
    }
  }, [dict]);

  const run = () => {
    if (!loaded) return;
    setBusy(true);
    setError(null);
    // Defer so the button's disabled state paints before the sync XML work.
    setTimeout(() => {
      try {
        const { parts, report, preview } = formatDocument(new Map(loaded.parts), settings);
        const blob = writeZip(
          parts,
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        );
        setResult({ after: preview, report, blob, name: `${baseName(loaded.file.name)}-formatted.docx` });
      } catch (err) {
        setError(err instanceof Error ? err.message : dict.states.error);
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  const changed = useMemo(
    () => (result ? result.report.applied.length + result.report.skipped.length > 0 : false),
    [result],
  );

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={title}>
      <Panel className="flex flex-col gap-2 border-l-2 border-l-accent p-4">
        <p className="text-sm text-ink">
          {translateLabel(
            dict,
            "This tool restyles the document you upload. It never rewrites, shortens or deletes text, and the original file is never overwritten — the result is a new .docx download.",
          )}
        </p>
        <p className="text-xs leading-relaxed text-muted">
          {translateLabel(
            dict,
            "Only formatting properties are changed: paragraph and character styles, section margins, heading numbering, headers, footers and the table of contents field. Tables, images, equations, citations and reference lists keep their content; anything that cannot be guaranteed is listed in the report for manual review.",
          )}
        </p>
      </Panel>

      {!loaded && (
        <>
          <Dropzone
            accept={["application/vnd.openxmlformats-officedocument.wordprocessingml.document"]}
            multiple={false}
            onFiles={(f) => void onFiles(f)}
          />
          {error && (
            <Panel className="border-l-2 border-l-danger p-4">
              <p role="alert" className="text-sm text-danger-text">{error}</p>
            </Panel>
          )}
        </>
      )}

      {loaded && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-ink">{loaded.file.name}</p>
              <p className="font-mono text-meta text-muted">
                {loaded.beforeReport.counts.paragraphs} {translateLabel(dict, "paragraphs")} ·{" "}
                {loaded.beforeReport.counts.headings} {translateLabel(dict, "Headings")} ·{" "}
                {loaded.beforeReport.counts.tables} {translateLabel(dict, "Tables")} ·{" "}
                {loaded.beforeReport.counts.images} {translateLabel(dict, "Images")}
              </p>
            </div>
            <Button tone="quiet" onClick={() => { setLoaded(null); setResult(null); }}>
              {dict.tool.clear}
            </Button>
          </div>

          <PreviewPanel
            title={translateLabel(dict, "Before")}
            blocks={loaded.before}
            plain
            note={
              loaded.beforeReport.hasExistingToc
                ? translateLabel(dict, "Existing table of contents detected.")
                : undefined
            }
          />

          <div className="flex flex-col gap-4">
            <Setting label="Preset" hint={presets[preset].note}>
              <Select value={preset} onChange={choosePreset} options={presetOptions} ariaLabel="Preset" />
            </Setting>

            <details className="rounded-xs border border-rule bg-surface p-4" open>
              <summary className="cursor-pointer text-sm font-medium text-ink">
                {translateLabel(dict, "Page and body text")}
              </summary>
              <div className="mt-4 flex flex-col gap-5">
                <div className="flex flex-wrap gap-5">
                  <NumberInput label="Top margin (cm)" value={settings.margins.top} min={1} max={6} onChange={(v) => patch({ margins: { ...settings.margins, top: v } })} className="w-24" />
                  <NumberInput label="Bottom (cm)" value={settings.margins.bottom} min={1} max={6} onChange={(v) => patch({ margins: { ...settings.margins, bottom: v } })} className="w-24" />
                  <NumberInput label="Left (cm)" value={settings.margins.left} min={1} max={6} onChange={(v) => patch({ margins: { ...settings.margins, left: v } })} className="w-24" />
                  <NumberInput label="Right (cm)" value={settings.margins.right} min={1} max={6} onChange={(v) => patch({ margins: { ...settings.margins, right: v } })} className="w-24" />
                </div>
                <div className="flex flex-wrap gap-5">
                  <Setting label="Font">
                    <Select value={settings.fontFamily} onChange={(v) => patch({ fontFamily: v })} options={FONTS} ariaLabel="Font" />
                  </Setting>
                  <NumberInput label="Body size (pt)" value={settings.bodySize} min={8} max={18} onChange={(v) => patch({ bodySize: v })} />
                  <Setting label="Line spacing">
                    <Select value={String(settings.lineSpacing)} onChange={(v) => patch({ lineSpacing: Number(v) })} options={SPACING} ariaLabel="Line spacing" />
                  </Setting>
                  <Setting label="Alignment">
                    <Select value={settings.align} onChange={(v) => patch({ align: v as AcademicSettings["align"] })} options={ALIGN} ariaLabel="Alignment" />
                  </Setting>
                  <NumberInput label="First line indent (cm)" value={settings.firstLineIndent} min={0} max={3} onChange={(v) => patch({ firstLineIndent: v })} className="w-28" />
                </div>
              </div>
            </details>

            <details className="rounded-xs border border-rule bg-surface p-4">
              <summary className="cursor-pointer text-sm font-medium text-ink">
                {translateLabel(dict, "Headings")}
              </summary>
              <div className="mt-4 flex flex-col gap-5">
                {([0, 1, 2] as const).map((index) => {
                  const heading = settings.headings[index];
                  const label = index === 0 ? "Chapter (BAB)" : index === 1 ? "Sub-chapter" : "Sub-sub-chapter";
                  return (
                    <div key={index} className="flex flex-col gap-3 border-b border-rule pb-4 last:border-b-0 last:pb-0">
                      <p className="font-mono text-meta text-muted">{translateLabel(dict, label)}</p>
                      <div className="flex flex-wrap items-end gap-5">
                        <NumberInput label="Size (pt)" value={heading.sizePt} min={8} max={20} onChange={(v) => patchHeading(index, { sizePt: v })} />
                        <Setting label="Alignment">
                          <Select value={heading.align} onChange={(v) => patchHeading(index, { align: v as AcademicSettings["headings"][number]["align"] })} options={ALIGN} ariaLabel={`${label} alignment`} />
                        </Setting>
                        <NumberInput label="Space before (pt)" value={heading.spaceBefore} min={0} max={48} onChange={(v) => patchHeading(index, { spaceBefore: v })} className="w-28" />
                        <NumberInput label="Space after (pt)" value={heading.spaceAfter} min={0} max={48} onChange={(v) => patchHeading(index, { spaceAfter: v })} className="w-28" />
                        <div className="flex items-end gap-4 pb-2">
                          <Checkbox label="Bold" checked={heading.bold} onChange={(v) => patchHeading(index, { bold: v })} />
                          <Checkbox label="ALL CAPS" checked={heading.allCaps} onChange={(v) => patchHeading(index, { allCaps: v })} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>

            <details className="rounded-xs border border-rule bg-surface p-4">
              <summary className="cursor-pointer text-sm font-medium text-ink">
                {translateLabel(dict, "Numbering, pages, header and contents")}
              </summary>
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex flex-wrap gap-6">
                  <Checkbox label="Number chapters (BAB I, 1.1, 1.1.1)" checked={settings.numbering} onChange={(v) => patch({ numbering: v })} />
                  <Checkbox label="Page numbers" checked={settings.pageNumbers} onChange={(v) => patch({ pageNumbers: v })} />
                  <Checkbox label="Insert table of contents field" checked={settings.toc} onChange={(v) => patch({ toc: v })} />
                </div>
                {settings.pageNumbers && (
                  <Setting label="Page number position">
                    <Select value={settings.pageNumberPosition} onChange={(v) => patch({ pageNumberPosition: v as AcademicSettings["pageNumberPosition"] })} options={PAGE_NUMBERS} ariaLabel="Page number position" />
                  </Setting>
                )}
                <Checkbox label="Add a header" checked={settings.header} onChange={(v) => patch({ header: v })} />
                {settings.header && (
                  <Setting label="Header text">
                    <Field type="text" value={settings.headerText} onChange={(e) => patch({ headerText: e.target.value })} className="max-w-96" />
                  </Setting>
                )}
                <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
                  {translateLabel(
                    dict,
                    "Chapter numbering only applies to headings the formatter can recognise. Front and back matter (Kata Pengantar, Daftar Isi, Daftar Pustaka, …) is styled but never numbered.",
                  )}
                </p>
              </div>
            </details>
          </div>

          {error && (
            <Panel className="border-l-2 border-l-danger p-4">
              <p role="alert" className="text-sm text-danger-text">{error}</p>
            </Panel>
          )}

          <div className="flex flex-wrap gap-3">
            <Button tone="primary" className="min-h-11" onClick={run} disabled={busy}>
              {busy
                ? translateLabel(dict, "Formatting…")
                : translateLabel(dict, "Format document")}
            </Button>
            {result && (
              <Button tone="secondary" className="min-h-11" onClick={() => downloadBlob(result.blob, result.name)}>
                {dict.tool.download} {result.name}
              </Button>
            )}
          </div>
        </>
      )}

      {result && (
        <>
          <Panel className="flex flex-col gap-3 p-5">
            <h2 className="font-display text-base font-semibold text-ink">
              {translateLabel(dict, "Formatting report")}
            </h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
              {[
                ["Paragraphs", result.report.counts.paragraphs],
                ["Headings", result.report.counts.headings],
                ["Captions", result.report.counts.captions],
                ["Tables", result.report.counts.tables],
                ["Images", result.report.counts.images],
                ["Equations", result.report.counts.equations],
                ["Citation-like", result.report.counts.citations],
                ["List items", result.report.counts.listItems],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-baseline justify-between gap-3 border-b border-rule pb-1">
                  <dt className="text-xs text-muted">{translateLabel(dict, String(label))}</dt>
                  <dd className="font-mono text-sm text-ink tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-col gap-2">
              <p className="font-mono text-meta text-muted">{translateLabel(dict, "Applied")}</p>
              <ul className="flex flex-col gap-1 text-sm text-ink">
                {result.report.applied.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="text-accent-text">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {result.report.skipped.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="font-mono text-meta text-muted">{translateLabel(dict, "Needs manual review")}</p>
                <ul className="flex flex-col gap-2 text-sm">
                  {result.report.skipped.map((item, i) => (
                    <li key={`${item.item}-${i}`} className="flex flex-col gap-0.5">
                      <span className="text-ink">{item.item}</span>
                      <span className="text-xs leading-relaxed text-muted">{item.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.report.warnings.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="font-mono text-meta text-muted">{translateLabel(dict, "Notes")}</p>
                <ul className="flex list-disc flex-col gap-1 pl-5 text-xs leading-relaxed text-muted">
                  {result.report.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-muted">
              {changed
                ? translateLabel(
                    dict,
                    "Compare the before and after previews below. Word shows the final pagination once the file is opened.",
                  )
                : translateLabel(dict, "Nothing was changed.")}
            </p>
          </Panel>

          <PreviewPanel title={translateLabel(dict, "After")} blocks={result.after} />
        </>
      )}
    </div>
  );
}

function PreviewPanel({
  title,
  blocks,
  plain = false,
  note,
}: {
  title: string;
  blocks: PreviewBlock[];
  plain?: boolean;
  note?: string;
}) {
  const dict = useDict();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-meta text-muted">{title}</p>
        {note && <p className="text-xs text-muted">{note}</p>}
      </div>
      <div className="max-h-96 overflow-auto rounded-xs border border-rule bg-surface p-4">
        {blocks.length === 0 && (
          <p className="text-sm text-muted">{translateLabel(dict, "No text blocks detected.")}</p>
        )}
        <div className="flex flex-col gap-2">
          {blocks.map((block, i) => {
            if (block.kind === "image") {
              return (
                <p key={i} className="rounded-xs border border-dashed border-rule px-3 py-2 text-xs text-muted">
                  {translateLabel(dict, "[image kept in place]")}
                </p>
              );
            }
            if (block.kind === "table") {
              return (
                <div key={i} className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <tbody>
                      {(block.cellRows ?? []).map((row, r) => (
                        <tr key={r}>
                          {row.map((cell, c) => (
                            <td key={c} className="border border-rule px-2 py-1 text-ink">
                              {cell || "\u00a0"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            if (block.kind === "pagebreak") return <hr key={i} className="border-rule" />;

            const isHeading = block.kind === "heading";
            const size = block.sizePt ? `${Math.min(20, block.sizePt)}pt` : undefined;
            return (
              <p
                key={i}
                className={plain ? "text-sm text-ink" : "text-ink"}
                style={{
                  fontSize: plain ? undefined : size,
                  textAlign: block.align === "both" ? "justify" : (block.align as "left" | undefined),
                  fontWeight: block.bold || isHeading ? 600 : undefined,
                  textTransform: block.caps ? "uppercase" : undefined,
                  fontStyle: block.caption ? "italic" : undefined,
                  textIndent: block.indentCm ? `${block.indentCm}em` : undefined,
                  lineHeight: block.spacing ?? undefined,
                  marginTop: isHeading && block.level === 1 ? "0.5em" : undefined,
                }}
              >
                {block.text}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}