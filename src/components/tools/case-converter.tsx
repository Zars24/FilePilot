"use client";

import { useMemo, useState } from "react";
import { cx } from "@/components/ui/primitives";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { convertCase, type CaseMode } from "@/features/text/case";
import { LoadTextButton, OutputArea, TextArea, TextWorkbench } from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const MODES: { value: CaseMode; label: string; sample: string }[] = [
  { value: "upper", label: "UPPER CASE", sample: "EVERY LETTER CAPITAL" },
  { value: "lower", label: "lower case", sample: "every letter small" },
  { value: "title", label: "Title Case", sample: "Every Word Capitalised" },
  { value: "sentence", label: "Sentence case", sample: "Only the first letter" },
  { value: "camel", label: "camelCase", sample: "everyWordJoined" },
  { value: "pascal", label: "PascalCase", sample: "EveryWordJoined" },
  { value: "snake", label: "snake_case", sample: "every_word_joined" },
  { value: "kebab", label: "kebab-case", sample: "every-word-joined" },
  { value: "constant", label: "CONSTANT_CASE", sample: "EVERY_WORD_JOINED" },
  { value: "alternating", label: "aLtErNaTiNg", sample: "alternating letters" },
  { value: "inverse", label: "InVeRsE", sample: "Swaps each letter" },
];

export function CaseConverterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState("");
  const [mode, setMode] = useState<CaseMode>("title");

  const converted = useMemo(() => convertCase(text, mode), [text, mode]);

  return (
    <TextWorkbench label={label.title}>
      <TextArea
        label="Input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={8}
        mono={false}
        placeholder="Type or paste text to convert."
      />

      <div className="flex flex-wrap gap-1">
        <LoadTextButton onText={setText} />
      </div>

      <div role="group" aria-label={translateLabel(dict, "Case style")} className="flex flex-wrap gap-1.5">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={mode === item.value}
            onClick={() => setMode(item.value)}
            className={cx(
              "min-h-11 rounded-xs border px-2.5 py-1.5 text-sm transition-colors duration-[var(--duration-fast)] sm:min-h-8",
              mode === item.value
                ? "border-accent-text/60 bg-rule/30 text-ink"
                : "border-rule bg-surface text-muted hover:border-ink/40 hover:text-ink",
            )}
            title={item.sample}
          >
            {translateLabel(dict, item.label)}
          </button>
        ))}
      </div>

      <OutputArea label="Converted" value={converted} filename="converted.txt" rows={8} />

      <p className="text-xs leading-relaxed text-muted">
        {translateLabel(
          dict,
          "camelCase, PascalCase, snake_case and kebab-case also split existing camelCase and snake_case words before joining them.",
        )}
      </p>
    </TextWorkbench>
  );
}