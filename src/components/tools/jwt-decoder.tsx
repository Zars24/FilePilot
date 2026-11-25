"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { decodeJwt } from "@/features/data/jwt";
import { Badge, Panel } from "@/components/ui/primitives";
import {
  CopyButton,
  ErrorNote,
  LoadTextButton,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

export function JwtDecoderTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [token, setToken] = useState("");

  const decoded = useMemo(() => (token.trim() ? decodeJwt(token) : null), [token]);

  return (
    <TextWorkbench label={label.title}>
      <Panel className="border-l-2 border-l-accent p-3">
        <p className="text-sm text-ink">
          {translateLabel(
            dict,
            "Decoding only. This tool reads the header and payload. It does not verify the signature, so a decoded token is not proof that it is genuine. Anything encoded in a JWT can be read by anyone — never put secrets in one.",
          )}
        </p>
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <LoadTextButton onText={setToken} label="Load .txt" />
        <button
          type="button"
          onClick={() => setToken(SAMPLE)}
          className="text-sm text-accent-text underline underline-offset-2"
        >
          {translateLabel(dict, "Load a sample token")}
        </button>
      </div>

      <TextArea
        label="JWT (header.payload.signature)"
        value={token}
        onChange={setToken}
        onDropText={setToken}
        rows={5}
        invalid={decoded !== null && !decoded.ok}
        placeholder="eyJhbGciOi..."
      />

      {decoded && !decoded.ok && <ErrorNote>{decoded.error}</ErrorNote>}

      {decoded?.ok && (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge tone="muted">alg: {String(decoded.header.alg ?? "—")}</Badge>
            <Badge tone="muted">typ: {String(decoded.header.typ ?? "—")}</Badge>
            {decoded.times.expiresAt && (
              <Badge tone={decoded.expired ? "soon" : "accent"}>
                {decoded.expired ? "Expired" : "Not expired"}
              </Badge>
            )}
            {decoded.notYetValid && <Badge tone="soon">Not valid yet</Badge>}
          </div>

          <JsonBlock title="Header" value={decoded.header} />
          <JsonBlock title="Payload" value={decoded.payload} />

          <dl className="grid gap-px overflow-hidden rounded-xs border border-rule bg-rule sm:grid-cols-3">
            <TimeRow label="Issued at (iat)" value={decoded.times.issuedAt} />
            <TimeRow label="Expires at (exp)" value={decoded.times.expiresAt} />
            <TimeRow label="Not before (nbf)" value={decoded.times.notBefore} />
          </dl>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{translateLabel(dict, "Signature (not verified)")}</span>
            <code className="break-all rounded-xs border border-rule bg-canvas px-3 py-2 font-mono text-xs text-muted">
              {decoded.signature || "(empty)"}
            </code>
          </div>
        </>
      )}
    </TextWorkbench>
  );
}

function JsonBlock({ title, value }: { title: string; value: Record<string, unknown> }) {
  const text = JSON.stringify(value, null, 2);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-mono text-meta text-muted">{title}</h2>
        <CopyButton value={text} label={`Copy ${title.toLowerCase()}`} />
      </div>
      <TextArea label={`${title} JSON`} value={text} readOnly rows={8} />
    </div>
  );
}

function TimeRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex flex-col gap-0.5 bg-surface px-3 py-2">
      <dt className="font-mono text-meta text-muted">{label}</dt>
      <dd className="break-all font-mono text-xs text-ink">{value ?? "—"}</dd>
    </div>
  );
}