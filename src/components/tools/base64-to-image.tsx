"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { downloadBlob } from "@/components/files/result-panel";
import { formatBytes } from "@/components/files/file-list";
import { useDict } from "@/components/providers/preferences";
import type { ToolMeta } from "@/features/registry";

type Decoded = { name: string; blob: Blob; width: number; height: number };

const DATA_URL = /^data:[^;,]+(;[^,]*)?;base64,[a-z0-9+/=\s]+$/i;

function humanError(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function Base64ToImageTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Decoded[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    return () => previews.forEach(URL.revokeObjectURL);
  }, [previews]);

  const decode = useCallback(async () => {
    const trimmed = input.trim().replace(/^["']|["']$/g, "");
    if (!trimmed) {
      setError(dict.v2.emptyInput);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Accept both a full data URL and bare base64; bare input is assumed PNG.
      const isDataUrl = trimmed.startsWith("data:");
      const dataUrl = isDataUrl ? trimmed : `data:image/png;base64,${trimmed}`;
      if (isDataUrl && !DATA_URL.test(trimmed)) {
        throw new Error(dict.v2.invalidDataUrl);
      }

      const response = await fetch(dataUrl);
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        throw new Error(dict.v2.notAnImage);
      }

      const { width, height } = await new Promise<{ width: number; height: number }>(
        (resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
          img.onerror = () => reject(new Error(dict.v2.notAnImage));
          img.src = dataUrl;
        },
      );

      const ext = blob.type.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
      const name = `${dict.v2.decoded}-${results.length + 1}.${ext}`;
      setResults((prev) => [...prev, { name, blob, width, height }]);
      setPreviews((prev) => [...prev, URL.createObjectURL(blob)]);
      setInput("");
    } catch (err) {
      setError(humanError(err, dict.states.error));
    } finally {
      setBusy(false);
    }
  }, [input, results.length, dict]);

  const addFile = async (file: File) => {
    const text = await file.text();
    setInput(text);
  };

  const title = dict.tools[tool.slug].title;

  return (
    <div className="flex flex-col gap-6" role="region" aria-label={title}>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink">{dict.v2.base64Input}</span>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={6}
          spellCheck={false}
          placeholder="data:image/png;base64,iVBORw0KGgo…"
          className="w-full resize-y rounded-[2px] border border-rule bg-surface px-3 py-2 font-mono text-xs text-ink placeholder:text-muted focus:border-accent-text"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button tone="primary" className="min-h-11" onClick={decode} disabled={busy || !input.trim()}>
          {busy ? dict.states.loading : dict.v2.decode}
        </Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-[2px] border border-rule bg-surface px-3 text-sm text-ink hover:border-ink/40">
          {dict.v2.loadFromFile}
          <input
            type="file"
            accept=".txt,.b64,text/plain"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void addFile(f);
              e.target.value = "";
            }}
          />
        </label>
        <Button tone="quiet" onClick={() => { setInput(""); setError(null); }}>
          {dict.tool.clear}
        </Button>
      </div>

      {error && (
        <Panel className="border-l-2 border-l-danger p-4">
          <p role="alert" className="text-sm text-danger">{error}</p>
        </Panel>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-base font-semibold text-ink">{dict.v2.result}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {results.map((r, i) => (
              <li key={r.name}>
                <Panel className="flex flex-col gap-2 p-3">
                  <div className="overflow-hidden rounded-[2px] border border-rule bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element -- blob: object URL */}
                    <img src={previews[i]} alt={r.name} className="block max-h-40 w-full object-contain" />
                  </div>
                  <span className="truncate text-sm text-ink" title={r.name}>{r.name}</span>
                  <span className="font-mono text-[11px] text-muted">
                    {r.width} × {r.height} px · {formatBytes(r.blob.size)}
                  </span>
                  <Button tone="secondary" onClick={() => downloadBlob(r.blob, r.name)}>
                    {dict.tool.download}
                  </Button>
                </Panel>
              </li>
            ))}
          </ul>
          <Button tone="quiet" onClick={() => setResults([])}>
            {dict.tool.clear}
          </Button>
        </div>
      )}

      <p className="text-xs text-muted">{dict.v2.base64Hint}</p>
    </div>
  );
}