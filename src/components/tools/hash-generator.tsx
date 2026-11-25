"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Panel } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { HASH_ALGORITHMS, hashBuffer, hashText, hmac, type HashAlgorithm } from "@/features/data/hash";
import { formatBytes } from "@/components/files/file-list";
import { Checkbox, Select } from "@/components/tools/controls";
import {
  CopyButton,
  ErrorNote,
  LoadTextButton,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

type Source = "text" | "file";

export function HashGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>("SHA-256");
  const [source, setSource] = useState<Source>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ name: string; size: number; buffer: ArrayBuffer } | null>(null);
  const [digest, setDigest] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [withHmac, setWithHmac] = useState(false);
  const [key, setKey] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const compute = useCallback(async () => {
    setError(null);
    setDigest("");
    try {
      if (withHmac) {
        if (!key) {
          setError(translateLabel(dict, "Enter an HMAC key, or turn HMAC off."));
          return;
        }
        if (source === "file") {
          setError(translateLabel(dict, "HMAC works on text. Switch to the text tab."));
          return;
        }
        setDigest(await hmac(text, { key, algorithm: algorithm === "SHA-512" ? "SHA-512" : "SHA-256" }));
        return;
      }
      if (source === "file") {
        if (!file) {
          setError(translateLabel(dict, "Choose a file first."));
          return;
        }
        setDigest(await hashBuffer(file.buffer, algorithm));
        return;
      }
      setDigest(await hashText(text, algorithm));
    } catch (err) {
      setError(err instanceof Error ? err.message : translateLabel(dict, "The hash could not be computed."));
    }
  }, [source, text, file, algorithm, withHmac, key, dict]);

  // Recompute shortly after typing stops, so a fast typist does not queue hashes.
  useEffect(() => {
    if (source !== "text" || text === "" || withHmac) return;
    const timer = setTimeout(() => void compute(), 120);
    return () => clearTimeout(timer);
  }, [text, algorithm, source, withHmac, compute]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Algorithm")}</span>
          <Select
            value={algorithm}
            onChange={(value) => setAlgorithm(value as HashAlgorithm)}
            options={HASH_ALGORITHMS.map((a) => ({ value: a.value, label: a.note ? `${a.label} — ${a.note}` : a.label }))}
            ariaLabel="Hash algorithm"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Input")}</span>
          <Select
            value={source}
            onChange={(value) => setSource(value as Source)}
            options={[
              { value: "text", label: "Text" },
              { value: "file", label: "File" },
            ]}
            ariaLabel="Input source"
          />
        </label>
        <Button tone="primary" onClick={compute}>
          {translateLabel(dict, "Compute")}
        </Button>
      </div>

      {source === "text" ? (
        <>
          <TextArea
            label="Text"
            value={text}
            onChange={setText}
            onDropText={setText}
            rows={8}
            placeholder="Type or paste text to hash."
          />
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox
              label="Use HMAC with a secret key"
              checked={withHmac}
              onChange={(value) => {
                setWithHmac(value);
                if (value && algorithm !== "SHA-256" && algorithm !== "SHA-512") setAlgorithm("SHA-256");
              }}
            />
            <LoadTextButton onText={setText} />
          </div>
          {withHmac && (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{translateLabel(dict, "HMAC key")}</span>
              <input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                type="password"
                className="w-full max-w-md rounded-xs border border-rule bg-surface px-3 py-2 font-mono text-sm text-ink"
              />
              <span className="text-xs text-muted">HMAC supports SHA-256 and SHA-512 only.</span>
            </label>
          )}
        </>
      ) : (
        <>
          <input
            ref={fileRef}
            type="file"
            aria-label={translateLabel(dict, "Choose a file to hash")}
            className="sr-only"
            onChange={async (e) => {
              const picked = e.target.files?.[0];
              if (picked) {
                setFile({ name: picked.name, size: picked.size, buffer: await picked.arrayBuffer() });
                setDigest("");
              }
              e.target.value = "";
            }}
          />
          <Button tone="secondary" onClick={() => fileRef.current?.click()}>
            {file ? "Choose another file" : "Choose a file"}
          </Button>
          {file && (
            <Panel className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="truncate text-sm text-ink">{file.name}</span>
              <span className="font-mono text-xs text-muted">{formatBytes(file.size)}</span>
            </Panel>
          )}
          <p className="text-xs text-muted">
            {translateLabel(dict, "Large files are read in memory once. Nothing is uploaded.")}
          </p>
        </>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="flex flex-col gap-2">
        <TextArea label={`${algorithm}${withHmac ? " HMAC" : ""} digest`} value={digest} readOnly rows={3} />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={digest} />
          <Button
            tone="quiet"
            onClick={async () => {
              if (!digest) return;
              await navigator.clipboard.writeText(digest.toUpperCase()).catch(() => {});
            }}
            disabled={!digest}
          >
            {translateLabel(dict, "Copy uppercase")}
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "SHA-1 and MD5 are included for checksums and legacy interop. Do not use them for passwords or signatures - use SHA-256 or stronger.",
        )}
      </p>
    </TextWorkbench>
  );
}