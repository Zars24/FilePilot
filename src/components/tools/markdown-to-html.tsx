"use client";

import { useCallback, useState } from "react";
import { ToolShell } from "@/components/tools/tool-shell";
import { Setting, baseName } from "@/components/tools/controls";
import { Field } from "@/components/ui/primitives";
import { LIMITS } from "@/lib/files/validate";
import { markdownToHtml } from "@/features/doc/markdown";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import type { ToolMeta } from "@/features/registry";
import type { ToolResult } from "@/components/files/use-tool";

export function MarkdownToHtmlTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const [title, setTitle] = useState("");

  const process = useCallback(
    async (
      files: File[],
      onProgress: (file: string, pct: number) => void,
      signal: AbortSignal,
    ): Promise<ToolResult[]> => {
      const file = files[0];
      onProgress(file.name, 30);
      const source = await file.text();
      if (!source.trim()) throw new Error(translateLabel(dict, "This Markdown file is empty."));
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");

      const pageTitle = title.trim() || baseName(file.name);
      const html = markdownToHtml(source, pageTitle);
      onProgress(file.name, 100);
      return [
        {
          name: `${baseName(file.name)}.html`,
          blob: new Blob([html], { type: "text/html;charset=utf-8" }),
          mime: "text/html",
        },
      ];
    },
    [title, dict],
  );

  return (
    <ToolShell
      tool={tool}
      accepts={["text/markdown", "text/plain", "text/x-markdown"]}
      multiple={false}
      maxFiles={1}
      maxBytes={LIMITS.textBytes}
      process={process}
      settings={
        <div className="flex flex-col gap-3">
          <Setting label="Page title" hint="Used in the browser tab. Defaults to the file name.">
            <Field
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional"
              className="max-w-80"
            />
          </Setting>
          <p className="max-w-[60ch] text-xs leading-relaxed text-muted">
            {translateLabel(
              dict,
              "The result is one self-contained .html file with its own styles and no external assets - open it in any browser, or host it anywhere. Raw HTML in the source is escaped, not executed.",
            )}
          </p>
        </div>
      }
    />
  );
}