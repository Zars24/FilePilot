// Markdown subset: headings, paragraphs, lists, quotes, fenced code, GFM tables,
// horizontal rules and inline bold/italic/code/links. Deliberately small - the
// goal is faithful conversion of everyday documents, not CommonMark conformance.
import type { DocBlock } from "./model";

export type MdInline = { text: string; bold?: boolean; italic?: boolean; code?: boolean; href?: string };

export type MdBlock =
  | { kind: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string; inlines: MdInline[] }
  | { kind: "paragraph"; text: string; inlines: MdInline[] }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "code"; language: string; text: string }
  | { kind: "table"; header: string[]; rows: string[][] }
  | { kind: "rule" };

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

export function parseInline(text: string): MdInline[] {
  const out: MdInline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > last) out.push({ text: text.slice(last, index) });
    const token = match[0];
    if (token.startsWith("**") || token.startsWith("__")) {
      out.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith("`")) {
      out.push({ text: token.slice(1, -1), code: true });
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link) out.push({ text: link[1], href: link[2] });
      else out.push({ text: token });
    } else {
      out.push({ text: token.slice(1, -1), italic: true });
    }
    last = index + token.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out.length ? out : [{ text }];
}

export function inlineText(inlines: readonly MdInline[]): string {
  return inlines.map((i) => i.text).join("");
}

function splitRow(line: string): string[] {
  return line
    .replace(/^\s*\|/, "")
    .replace(/\|\s*$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

export function parseMarkdown(source: string): MdBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }
    if (/^```/.test(line.trim())) {
      const language = line.trim().slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) code.push(lines[i++]);
      i++;
      blocks.push({ kind: "code", language, text: code.join("\n") });
      continue;
    }
    if (/^(---|\*\*\*|___)\s*$/.test(line)) {
      blocks.push({ kind: "rule" });
      i++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const text = heading[2].replace(/\s#+\s*$/, "").trim();
      blocks.push({ kind: "heading", level, text, inlines: parseInline(text) });
      i++;
      continue;
    }
    if (/^\|.*\|/.test(line) && /^\|?\s*:?-{2,}/.test(lines[i + 1] ?? "")) {
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: "table", header, rows });
      continue;
    }
    if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s{0,3}\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s{0,3}([-*+]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s{0,3}([-*+]|\d+[.)])\s+/, "").trim());
        i++;
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }
    if (/^\s{0,3}>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
        i++;
      }
      blocks.push({ kind: "quote", text: quote.join(" ").trim() });
      continue;
    }

    const paragraph: string[] = [line.trim()];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s|```|\s{0,3}([-*+]|\d+[.)])\s|\s{0,3}>|\|)/.test(lines[i]) &&
      !/^(---|\*\*\*|___)\s*$/.test(lines[i])
    ) {
      paragraph.push(lines[i].trim());
      i++;
    }
    const text = paragraph.join(" ");
    blocks.push({ kind: "paragraph", text, inlines: parseInline(text) });
  }
  return blocks;
}

export function markdownToBlocks(source: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const block of parseMarkdown(source)) {
    switch (block.kind) {
      case "heading":
        blocks.push({
          kind: "heading",
          level: Math.min(3, block.level) as 1 | 2 | 3,
          text: inlineText(block.inlines),
          runs: block.inlines.map((i) => ({
            text: i.text,
            bold: i.bold || block.level <= 3 || undefined,
            italic: i.italic,
          })),
        });
        break;
      case "paragraph":
        blocks.push({
          kind: "paragraph",
          text: inlineText(block.inlines),
          runs: block.inlines.map((i) => ({ text: i.text, bold: i.bold, italic: i.italic })),
        });
        break;
      case "list":
        for (const item of block.items) {
          const inlines = parseInline(item);
          blocks.push({
            kind: "paragraph",
            text: inlineText(inlines),
            runs: inlines.map((i) => ({ text: i.text, bold: i.bold, italic: i.italic })),
            list: { level: 0, ordered: block.ordered },
          });
        }
        break;
      case "quote":
        blocks.push({ kind: "paragraph", text: block.text, runs: [{ text: block.text, italic: true }] });
        break;
      case "code":
        for (const line of block.text.split("\n")) {
          blocks.push({ kind: "paragraph", text: line, runs: [{ text: line }] });
        }
        break;
      case "table":
        blocks.push({ kind: "table", rows: [block.header, ...block.rows], header: true });
        break;
      case "rule":
        blocks.push({ kind: "paragraph", text: "", runs: [] });
        break;
    }
  }
  return blocks;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInline(inlines: readonly MdInline[]): string {
  return inlines
    .map((node) => {
      const text = escapeHtml(node.text);
      if (node.code) return `<code>${text}</code>`;
      if (node.href) {
        const href = escapeHtml(node.href);
        return `<a href="${href}" rel="noopener noreferrer">${text}</a>`;
      }
      if (node.bold) return `<strong>${text}</strong>`;
      if (node.italic) return `<em>${text}</em>`;
      return text;
    })
    .join("");
}

export function markdownToHtml(source: string, title = "Document"): string {
  const body: string[] = [];
  for (const block of parseMarkdown(source)) {
    switch (block.kind) {
      case "heading":
        body.push(`<h${block.level}>${renderInline(block.inlines)}</h${block.level}>`);
        break;
      case "paragraph":
        body.push(`<p>${renderInline(block.inlines)}</p>`);
        break;
      case "list": {
        const tag = block.ordered ? "ol" : "ul";
        const items = block.items
          .map((item) => `<li>${renderInline(parseInline(item))}</li>`)
          .join("");
        body.push(`<${tag}>${items}</${tag}>`);
        break;
      }
      case "quote":
        body.push(`<blockquote><p>${renderInline(parseInline(block.text))}</p></blockquote>`);
        break;
      case "code":
        body.push(
          `<pre><code${block.language ? ` class="language-${escapeHtml(block.language)}"` : ""}>${escapeHtml(block.text)}</code></pre>`,
        );
        break;
      case "table": {
        const head = block.header.map((cell) => `<th>${renderInline(parseInline(cell))}</th>`).join("");
        const rows = block.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(parseInline(cell))}</td>`).join("")}</tr>`)
          .join("");
        body.push(`<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`);
        break;
      }
      case "rule":
        body.push("<hr>");
        break;
    }
  }

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    "<style>",
    "body{font:16px/1.6 Georgia,'Times New Roman',serif;max-width:42rem;margin:3rem auto;padding:0 1.25rem;color:#1c1a17;background:#faf8f4}",
    "h1,h2,h3,h4{font-family:Helvetica,Arial,sans-serif;line-height:1.25;margin:2rem 0 .75rem}",
    "h1{border-bottom:2px solid #1c1a17;padding-bottom:.35rem}",
    "code{font-family:ui-monospace,monospace;background:#efece5;padding:.1em .3em;border-radius:2px;font-size:.9em}",
    "pre{background:#1c1a17;color:#faf8f4;padding:1rem;overflow:auto}pre code{background:none;color:inherit}",
    "table{border-collapse:collapse;width:100%;margin:1.5rem 0}th,td{border:1px solid #c9c3b6;padding:.4rem .6rem;text-align:left}",
    "th{background:#efece5}blockquote{border-left:3px solid #b08d57;margin:1.5rem 0;padding:.25rem 0 .25rem 1rem;color:#57534a}",
    "a{color:#8a5a1e}hr{border:0;border-top:1px solid #c9c3b6;margin:2rem 0}",
    "@media print{body{margin:0;max-width:none}}",
    "</style>",
    "</head>",
    "<body>",
    ...body,
    "</body>",
    "</html>",
  ].join("\n");
}