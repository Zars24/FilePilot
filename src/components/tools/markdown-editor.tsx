"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { markdownToHtml } from "@/features/doc/markdown";
import { Checkbox } from "@/components/tools/controls";
import {
  DownloadButton,
  LoadTextButton,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const START = `# Markdown editor

Write on the left. The preview updates as you type.

- **Bold**, *italic* and \`inline code\`
- [Links](https://example.com)
- Lists, quotes and tables

> Everything is rendered locally, in this page.

| Feature | Ready |
| --- | --- |
| Tables | Yes |
| Code fences | Yes |
`;

export function MarkdownEditorTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(START);
  const [title, setTitle] = useState("Document");
  const [showPreview, setShowPreview] = useState(true);

  const html = useMemo(() => markdownToHtml(text, title || "Document"), [text, title]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink">{translateLabel(dict, "Document title")}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-64 rounded-xs border border-rule bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
        <Checkbox label="Show preview" checked={showPreview} onChange={setShowPreview} />
        <LoadTextButton onText={setText} label="Load .md" />
        <DownloadButton content={text} filename="document.md" mime="text/markdown;charset=utf-8" label="Download .md" />
        <DownloadButton content={html} filename="document.html" mime="text/html;charset=utf-8" label="Download .html" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea
          label="Markdown"
          value={text}
          onChange={setText}
          rows={24}
          placeholder="# Start writing"
        />

        {showPreview && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{translateLabel(dict, "Preview")}</span>
            <iframe
              title={translateLabel(dict, "Rendered preview")}
              srcDoc={html}
              sandbox=""
              className="h-full min-h-[32rem] w-full resize-y rounded-card border border-rule bg-white"
            />
          </div>
        )}
      </div>

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "Supports headings, lists, quotes, fenced code, tables and inline bold, italic, code and links. The preview is sandboxed, so scripts in the Markdown cannot run.",
        )}
      </p>
    </TextWorkbench>
  );
}