"use client";

import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { generateUuids, type UuidVersion } from "@/features/data/uuid";
import { Checkbox, NumberInput, Select } from "@/components/tools/controls";
import { CopyButton, DownloadButton, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

export function UuidGeneratorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [count, setCount] = useState(5);
  const [version, setVersion] = useState<UuidVersion>("v4");
  const [upper, setUpper] = useState(false);
  const [list, setList] = useState<string[]>(() => generateUuids(5, "v4", false));

  const generate = () => setList(generateUuids(count, version, upper));

  const output = list.join("\n");

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Version")}</span>
          <Select
            value={version}
            onChange={(value) => setVersion(value as UuidVersion)}
            options={[
              { value: "v4", label: "v4 — random" },
              { value: "v7", label: "v7 — time-ordered" },
            ]}
            ariaLabel="UUID version"
          />
        </label>
        <NumberInput label="How many" value={count} min={1} max={500} onChange={setCount} />
        <Checkbox label="Uppercase" checked={upper} onChange={setUpper} />
        <Button tone="primary" onClick={generate}>
          {translateLabel(dict, "Generate")}
        </Button>
      </div>

      <TextArea label="UUIDs" value={output} readOnly rows={12} />

      <div className="flex flex-wrap gap-2">
        <CopyButton value={output} label="Copy all" />
        <DownloadButton content={output} filename="uuids.txt" />
        <Button tone="quiet" onClick={() => setList([])}>
          {dict.tool.clear}
        </Button>
      </div>

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "v4 uses crypto.randomUUID. v7 puts a millisecond timestamp first, so IDs sort by creation time - handy for database keys.",
        )}
      </p>
    </TextWorkbench>
  );
}