"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { removeDuplicateLines, splitLines } from "@/features/text/lines";
import { Checkbox } from "@/components/tools/controls";
import {
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

export function RemoveDuplicateLinesTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [trim, setTrim] = useState(true);
  const [keepLast, setKeepLast] = useState(false);

  const result = useMemo(
    () => removeDuplicateLines(text, { ignoreCase, trim, keepLast }),
    [text, ignoreCase, trim, keepLast],
  );

  const inputLines = splitLines(text).length;

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Input — one item per line"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={10}
        placeholder={"apple\nbanana\napple\ncherry"}
      />

      <div className="flex flex-wrap items-center gap-4">
        <LoadTextButton onText={setText} />
        <Checkbox label="Ignore letter case" checked={ignoreCase} onChange={setIgnoreCase} />
        <Checkbox label="Ignore leading and trailing spaces" checked={trim} onChange={setTrim} />
        <Checkbox label="Keep the last copy instead of the first" checked={keepLast} onChange={setKeepLast} />
      </div>

      <StatGrid
        items={[
          { label: "Input lines", value: inputLines.toLocaleString("en-US") },
          { label: "Removed", value: result.removed.toLocaleString("en-US") },
          { label: "Kept", value: (inputLines - result.removed).toLocaleString("en-US") },
        ]}
      />

      <OutputArea label="Deduplicated" value={result.output} filename="no-duplicates.txt" rows={10} />
    </TextWorkbench>
  );
}