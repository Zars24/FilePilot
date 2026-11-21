"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { readPDFMetadata, writePDFMetadata, type PDFMetadata } from "@/features/pdf/edit";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

type Info = { creationDate: string; modificationDate: string; pageCount: number };

const EMPTY: PDFMetadata = {
  title: "",
  author: "",
  subject: "",
  keywords: "",
  creator: "",
  producer: "",
};

const FIELDS: { key: keyof PDFMetadata; label: string }[] = [
  { key: "title", label: "Title" },
  { key: "author", label: "Author" },
  { key: "subject", label: "Subject" },
  { key: "keywords", label: "Keywords" },
  { key: "creator", label: "Creator" },
  { key: "producer", label: "Producer" },
];

export function PDFMetadataTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [meta, setMeta] = useState<PDFMetadata>(EMPTY);
  const [info, setInfo] = useState<Info | null>(null);
  const [loaded, setLoaded] = useState(false);

  const onFiles = useCallback(async (files: File[]) => {
    setInfo(null);
    setLoaded(false);
    if (!files[0]) return;
    try {
      const { creationDate, modificationDate, pageCount, ...rest } = await readPDFMetadata(
        await files[0].arrayBuffer(),
      );
      setMeta(rest);
      setInfo({ creationDate, modificationDate, pageCount });
      setLoaded(true);
    } catch {
      setMeta(EMPTY);
    }
  }, []);

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 30);
      const data = await writePDFMetadata(await file.arrayBuffer(), meta);
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      onProgress(file.name, 100);

      return [
        {
          name: `${file.name.replace(/\.pdf$/i, "")}-metadata.pdf`,
          blob: new Blob([data.buffer as ArrayBuffer], { type: "application/pdf" }),
          mime: "application/pdf",
        },
      ];
    },
    [meta],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["application/pdf"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.pdfBytes}
      process={process}
      onFiles={onFiles}
      settings={
        <div className="flex flex-col gap-4">
          {loaded ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <Setting key={f.key} label={f.label}>
                  <Field
                    type="text"
                    value={meta[f.key]}
                    maxLength={300}
                    onChange={(e) => setMeta((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  />
                </Setting>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">{dict.states.loading}</p>
          )}

          {info && (
            <p className="font-mono text-xs text-muted">
              {dict.tool.pages}: {info.pageCount}
              {info.creationDate ? ` · created ${info.creationDate}` : ""}
              {info.modificationDate ? ` · modified ${info.modificationDate}` : ""}
            </p>
          )}
        </div>
      }
    />
  );
}