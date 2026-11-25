"use client";

import { useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { buildQuery, decodeUrl, encodeUrl, parseQuery } from "@/features/data/codec";
import { Button } from "@/components/ui/primitives";
import { Checkbox } from "@/components/tools/controls";
import {
  CopyButton,
  ErrorNote,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

type Mode = "encode" | "decode";

export function UrlEncoderTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [component, setComponent] = useState(true);

  const result = input.trim() ? (mode === "encode" ? encodeUrl(input, component) : decodeUrl(input, component)) : null;
  const query = mode === "decode" ? parseQuery(input) : null;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-center gap-2">
        {(["encode", "decode"] as const).map((value) => (
          <Button
            key={value}
            tone={mode === value ? "primary" : "secondary"}
            aria-pressed={mode === value}
            onClick={() => {
              setMode(value);
              setInput("");
            }}
          >
            {value === "encode" ? "Encode" : "Decode"}
          </Button>
        ))}
        <Checkbox
          label={component ? "Encode everything, including / and ?" : "Keep URL structure (/ ? & =)"}
          checked={component}
          onChange={setComponent}
        />
      </div>

      <TextArea
        label="Input"
        value={input}
        onChange={setInput}
        onDropText={setInput}
        rows={7}
        placeholder={mode === "encode" ? "search terms & more" : "search%20terms%20%26%20more"}
        invalid={result !== null && !result.ok}
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      <div className="flex flex-col gap-2">
        <TextArea label="Output" value={result?.ok ? result.output : ""} readOnly rows={7} />
        <div>
          <CopyButton value={result?.ok ? result.output : ""} />
        </div>
      </div>

      {query && query.rows.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-mono text-meta text-muted">{translateLabel(dict, "Query parameters")}</h2>
          <div className="overflow-hidden rounded-xs border border-rule">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="border-b border-rule bg-canvas px-3 py-1.5 text-left font-mono text-meta text-muted">
                    {translateLabel(dict, "Key")}
                  </th>
                  <th className="border-b border-rule bg-canvas px-3 py-1.5 text-left font-mono text-meta text-muted">
                    {translateLabel(dict, "Value")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.rows.map(([key, value], i) => (
                  <tr key={`${key}-${i}`} className="odd:bg-surface even:bg-canvas">
                    <td className="border-b border-rule px-3 py-1.5 font-mono text-xs text-ink">{key}</td>
                    <td className="border-b border-rule px-3 py-1.5 font-mono text-xs text-ink">{value || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <CopyButton value={buildQuery(query.rows)} label="Copy normalised query" />
          </div>
        </div>
      )}

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "This is percent-encoding on UTF-8 bytes, the same rule browsers use for URLs.",
        )}
      </p>
    </TextWorkbench>
  );
}