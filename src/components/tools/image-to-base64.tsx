"use client";

import { useCallback, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { Dropzone } from "@/components/files/dropzone";
import { downloadBlob } from "@/components/files/result-panel";
import { formatBytes } from "@/components/files/file-list";
import { baseName } from "@/components/tools/controls";
import { LIMITS } from "@/lib/files/validate";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";

type Encoded = { name: string; dataUrl: string; raw: string; bytes: number };

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

export function ImageToBase64Tool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [items, setItems] = useState<Encoded[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [withPrefix, setWithPrefix] = useState(true);

  const onFiles = useCallback(async (files: File[]) => {
    setError(null);
    const tooBig = files.find((f) => f.size > LIMITS.imageBytes);
    if (tooBig) {
      setError(`${tooBig.name} is larger than the ${Math.round(LIMITS.imageBytes / 1024 / 1024)} MB limit.`);
      return;
    }
    try {
      const encoded = await Promise.all(
        files.map(async (file) => {
          const dataUrl = await readAsDataUrl(file);
          return {
            name: baseName(file.name),
            dataUrl,
            raw: dataUrl.split(",")[1] ?? "",
            bytes: file.size,
          };
        }),
      );
      setItems((prev) => [...prev, ...encoded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.states.error);
    }
  }, [dict.states.error]);

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError(dict.v2.copyFailed);
    }
  };

  const title = dict.tools[tool.slug].title;

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={title}>
      <Dropzone accept={["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"]} multiple={true} onFiles={onFiles} />

      {error && (
        <Panel className="border-l-2 border-l-danger p-4">
          <p role="alert" className="text-sm text-danger">{error}</p>
        </Panel>
      )}

      {items.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={withPrefix}
                onChange={(e) => setWithPrefix(e.target.checked)}
                className="size-4 rounded-[2px] border border-rule accent-[var(--accent)]"
              />
              {dict.v2.includePrefix}
            </label>
            <Button tone="quiet" onClick={() => setItems([])}>
              {dict.tool.clear}
            </Button>
          </div>

          <ul className="flex flex-col gap-3">
            {items.map((item, i) => {
              const value = withPrefix ? item.dataUrl : item.raw;
              return (
                <li key={`${item.name}-${i}`}>
                  <Panel className="flex flex-col gap-2 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate text-sm text-ink" title={item.name}>{item.name}</span>
                      <span className="font-mono text-[11px] text-muted">
                        {formatBytes(item.bytes)} → {formatBytes(Math.round(item.raw.length * 0.75))} base64
                      </span>
                    </div>
                    <textarea
                      readOnly
                      value={value}
                      rows={3}
                      aria-label={`${dict.v2.base64For} ${item.name}`}
                      className="w-full resize-y rounded-[2px] border border-rule bg-canvas px-2 py-1.5 font-mono text-[11px] text-muted"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button tone="secondary" onClick={() => copy(item.name, value)}>
                        {copied === item.name ? dict.v2.copied : dict.v2.copy}
                      </Button>
                      <Button
                        tone="quiet"
                        onClick={() =>
                          downloadBlob(new Blob([value], { type: "text/plain;charset=utf-8" }), `${item.name}.txt`)
                        }
                      >
                        {dict.tool.download} .txt
                      </Button>
                    </div>
                  </Panel>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}