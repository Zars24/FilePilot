"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { formatHtml } from "@/features/data/html";
import { NumberInput } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `<div class="card"><h2>Hello</h2><p>Indent <strong>me</strong>, please.</p><ul><li>One</li><li>Two</li></ul></div>`;

export function HtmlFormatterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [indent, setIndent] = useState(2);

  const result = useMemo(() => (text.trim() ? formatHtml(text, indent) : null), [text, indent]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <NumberInput label="Indent spaces" value={indent} min={1} max={8} onChange={setIndent} />
        <LoadTextButton onText={setText} label="Load .html" />
      </div>

      <TextArea
        label="Input HTML"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
        invalid={result !== null && !result.ok}
        placeholder="<div><p>Paste your HTML</p></div>"
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      <OutputArea
        label="Formatted"
        value={result?.ok ? result.output : ""}
        filename="formatted.html"
        mime="text/html;charset=utf-8"
        rows={16}
      />

      <p className="text-xs text-muted">
        {translateLabel(dict, "Content inside <pre>, <textarea>, <script> and <style> is left exactly as written.")}
      </p>
    </TextWorkbench>
  );
}