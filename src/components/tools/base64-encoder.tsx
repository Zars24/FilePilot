"use client";

import { useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { decodeBase64, encodeBase64 } from "@/features/data/codec";
import { Button, cx } from "@/components/ui/primitives";
import { Checkbox } from "@/components/tools/controls";
import {
  CopyButton,
  DownloadButton,
  ErrorNote,
  LoadTextButton,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

type Mode = "encode" | "decode";

export function Base64EncoderTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [urlSafe, setUrlSafe] = useState(false);

  const result = input.trim()
    ? mode === "encode"
      ? encodeBase64(input, urlSafe)
      : decodeBase64(input)
    : null;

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
            {value === "encode" ? "Text → Base64" : "Base64 → Text"}
          </Button>
        ))}
        {mode === "encode" && (
          <Checkbox label="URL-safe (no +, / or =)" checked={urlSafe} onChange={setUrlSafe} />
        )}
      </div>

      <TextArea
        label={mode === "encode" ? "Plain text" : "Base64"}
        value={input}
        onChange={setInput}
        onDropText={setInput}
        rows={9}
        mono={mode === "decode"}
        invalid={result !== null && !result.ok}
        placeholder={mode === "encode" ? "Hello, world" : "SGVsbG8sIHdvcmxk"}
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      <div className="flex flex-col gap-2">
        <TextArea
          label={mode === "encode" ? "Base64 output" : "Decoded text"}
          value={result?.ok ? result.output : ""}
          readOnly
          rows={9}
          mono={mode === "encode"}
        />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={result?.ok ? result.output : ""} />
          <DownloadButton
            content={result?.ok ? result.output : ""}
            filename={mode === "encode" ? "encoded.txt" : "decoded.txt"}
          />
          <LoadTextButton onText={setInput} />
        </div>
      </div>

      <p className={cx("text-xs", "text-muted")}>
        {translateLabel(
          dict,
          "Text is encoded as UTF-8, so accents and emoji survive the round trip. For Base64 images, use the dedicated Image to Base64 tool.",
        )}
      </p>
    </TextWorkbench>
  );
}