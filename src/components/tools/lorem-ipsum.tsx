"use client";

import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { generateLorem, type LoremOptions } from "@/features/text/lorem";
import { Checkbox, NumberInput, Select } from "@/components/tools/controls";
import { OutputArea, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

export function LoremIpsumTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [options, setOptions] = useState<LoremOptions>({ unit: "paragraphs", count: 3, startWithClassic: true });
  const [output, setOutput] = useState(() =>
    generateLorem({ unit: "paragraphs", count: 3, startWithClassic: true }),
  );

  const generate = () => setOutput(generateLorem(options));

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Generate")}</span>
          <Select
            value={options.unit}
            onChange={(unit) => setOptions((o) => ({ ...o, unit: unit as LoremOptions["unit"] }))}
            options={[
              { value: "paragraphs", label: "Paragraphs" },
              { value: "sentences", label: "Sentences" },
              { value: "words", label: "Words" },
            ]}
            ariaLabel="Unit"
          />
        </label>
        <NumberInput
          label="How many"
          value={options.count}
          min={1}
          max={500}
          onChange={(count) => setOptions((o) => ({ ...o, count }))}
        />
        <Checkbox
          label="Start with “Lorem ipsum dolor sit amet”"
          checked={options.startWithClassic}
          onChange={(startWithClassic) => setOptions((o) => ({ ...o, startWithClassic }))}
        />
        <Button tone="primary" onClick={generate}>
          {translateLabel(dict, "Generate")}
        </Button>
      </div>

      <TextArea label="Output" value={output} readOnly rows={14} mono={false} />

      <OutputArea label="Copy or download" value={output} filename="lorem-ipsum.txt" rows={6} />
    </TextWorkbench>
  );
}