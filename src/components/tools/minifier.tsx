"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { detectLanguage, minifyByLanguage, type MinifyLanguage } from "@/features/data/minify";
import { Button } from "@/components/ui/primitives";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  StatGrid,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLES: Record<MinifyLanguage, string> = {
  html: `<!doctype html>
<html>
  <head>
    <title> Demo </title>
  </head>
  <body>
    <!-- this comment goes away -->
    <div class="card">
      <h1> Hello </h1>
      <p> Minified, not mangled. </p>
    </div>
  </body>
</html>`,
  css: `/* card styles */
.card {
  padding: 1rem 1.5rem;
  border: 1px solid #d8d2c4;
}

.card > h1 {
  font-size: 1.5rem;
  margin: 0 0 0.5rem 0;
}`,
  js: `// Greet the user
function greet(name) {
  const message = \`Hello, \${name}!\`; // template literal
  return message;
}

/* Run it */
console.log(greet("Ada"));`,
};

export function MinifierTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [language, setLanguage] = useState<MinifyLanguage>("css");
  const [text, setText] = useState(SAMPLES.css);

  const result = useMemo(() => (text.trim() ? minifyByLanguage(text, language) : null), [text, language]);
  const saved = result?.ok ? text.length - result.output.length : 0;

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-center gap-2">
        {(["html", "css", "js"] as const).map((value) => (
          <Button
            key={value}
            tone={language === value ? "primary" : "secondary"}
            aria-pressed={language === value}
            onClick={() => {
              setLanguage(value);
              setText(SAMPLES[value]);
            }}
          >
            {value.toUpperCase()}
          </Button>
        ))}
        <Button
          tone="quiet"
          onClick={() => setLanguage(detectLanguage(text))}
          title={translateLabel(dict, "Guess the language from the content")}
        >
          {translateLabel(dict, "Detect")}
        </Button>
        <LoadTextButton onText={setText} />
      </div>

      <TextArea
        label={`${language.toUpperCase()} input`}
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      {result?.ok && (
        <StatGrid
          items={[
            { label: "Before", value: `${text.length.toLocaleString("en-US")} B` },
            { label: "After", value: `${result.output.length.toLocaleString("en-US")} B` },
            {
              label: "Saved",
              value: `${text.length > 0 ? Math.round((saved / text.length) * 100) : 0}%`,
            },
          ]}
        />
      )}

      <OutputArea
        label="Minified"
        value={result?.ok ? result.output : ""}
        filename={`minified.${language === "js" ? "js" : language}`}
        rows={12}
      />

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "Safe mode: comments and redundant whitespace go, but names, semicolons and line breaks that JavaScript relies on are kept. Script and style content is never touched in HTML mode.",
        )}
      </p>
    </TextWorkbench>
  );
}