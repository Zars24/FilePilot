// Shared intermediate document model. Every reader (DOCX, XLSX, PPTX, Markdown,
// PDF) produces these blocks; the PDF flow writer and the DOCX writer consume
// them, so conversion logic lives in exactly two places.

export type DocRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
};

export type ListInfo = {
  level: number;
  ordered: boolean;
};

export type OrigFormat = {
  align?: string;
  sizePt?: number;
  lineSpacing?: number;
};

export type DocBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string; runs: DocRun[]; orig?: OrigFormat }
  | { kind: "paragraph"; text: string; runs: DocRun[]; list?: ListInfo; orig?: OrigFormat; caption?: boolean }
  | { kind: "table"; rows: string[][]; header: boolean }
  | { kind: "image"; data: Uint8Array; mime: string; alt?: string }
  | { kind: "pagebreak" };

export function runsToText(runs: DocRun[]): string {
  return runs.map((r) => r.text).join("");
}

export function plainText(blocks: DocBlock[]): string {
  const out: string[] = [];
  for (const block of blocks) {
    if (block.kind === "heading" || block.kind === "paragraph") out.push(block.text);
    else if (block.kind === "table") {
      for (const row of block.rows) out.push(row.join(" | "));
    }
  }
  return out.join("\n");
}

export function blocksFromPlainText(text: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    blocks.push({ kind: "paragraph", text: trimmed, runs: [{ text: trimmed }] });
  }
  return blocks;
}

export function isBlank(rows: string[][]): boolean {
  return rows.length === 0 || rows.every((row) => row.every((cell) => cell === ""));
}

export function trimGrid(rows: string[][]): string[][] {
  let height = rows.length;
  while (height > 0 && rows[height - 1].every((cell) => cell === "")) height--;
  const sliced = rows.slice(0, height);
  let width = 0;
  for (const row of sliced) width = Math.max(width, row.length);
  return sliced.map((row) => {
    const copy = [...row];
    while (copy.length < width) copy.push("");
    return copy;
  });
}