"use client";

import { useMemo, useState } from "react";
import { useDict } from "@/components/providers/preferences";
import { translateLabel } from "@/lib/i18n/label";
import { formatSql } from "@/features/data/sql";
import { NumberInput } from "@/components/tools/controls";
import {
  ErrorNote,
  LoadTextButton,
  OutputArea,
  TextArea,
  TextWorkbench,
} from "@/components/tools/text-workbench";
import type { ToolMeta } from "@/features/registry";

const SAMPLE = `select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true and u.created_at > '2024-01-01' group by u.id, u.name order by orders desc limit 20;`;

export function SqlFormatterTool({ tool }: { tool: ToolMeta }) {
  const dict = useDict();
  const label = dict.tools[tool.slug];
  const [text, setText] = useState(SAMPLE);
  const [indent, setIndent] = useState(2);

  const result = useMemo(() => (text.trim() ? formatSql(text, indent) : null), [text, indent]);

  return (
    <TextWorkbench label={label.title}>
      <div className="flex flex-wrap items-end gap-4">
        <NumberInput label="Indent spaces" value={indent} min={1} max={8} onChange={setIndent} />
        <LoadTextButton onText={setText} label="Load .sql" />
      </div>

      <TextArea
        label="SQL input"
        value={text}
        onChange={setText}
        onDropText={setText}
        rows={10}
        invalid={result !== null && !result.ok}
        placeholder="select * from users where id = 1"
      />

      {result && !result.ok && <ErrorNote>{result.error}</ErrorNote>}

      <OutputArea label="Formatted SQL" value={result?.ok ? result.output : ""} filename="query.sql" rows={16} />

      <p className="text-xs text-muted">
        {translateLabel(
          dict,
          "Strings, quoted identifiers and comments are never altered. This formats layout only — it does not parse or validate SQL semantics.",
        )}
      </p>
    </TextWorkbench>
  );
}