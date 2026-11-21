"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { formatXml } from "@/features/data/xml";
import { NumberInput } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<catalog><book id="1"><title>Dune</title><author>Frank Herbert</author></book><book id="2"><title>Neuromancer</title><author>William Gibson</author></book></catalog>`;

export function XmlFormatterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [indent, setIndent] = useState(2);

  const result = useMemo(() => (text.trim() ? formatXml(text, indent) : null), [text, indent]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <NumberInput label="Indent spaces" value={indent} min={1} max={8} onChange={setIndent} />
        <LoadTextButton onText={setText} label="Load .xml" />
      </div>

      <TextArea
        label="XML input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={12}
        invalid={result !== null && !result.ok}
        placeholder="<?xml version=&quot;1.0&quot;?><root><child>value</child></root>"
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      <OutputArea
        label="Formatted XML"
        value={result?.ok ? result.output : ""}
        filename="formatted.xml"
        mime="application/xml;charset=utf-8"
        rows={16}
      />
    </TextWorkbench>
  );
}