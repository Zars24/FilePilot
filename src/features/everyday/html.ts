// HTML renderer for the shared DocBlock model. The invoice, receipt and resume
// previews and their printouts come from the same blocks as the PDF export, so
// the screen, the print dialog and the downloaded file can never disagree.

import type { DocBlock } from "@/features/doc/model";
import { printHtml } from "./print";

function esc(text: string): string {
  return text.replace(/[&<>"]/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : "&quot;",
  );
}

export function blocksToHtml(blocks: DocBlock[]): string {
  const parts: string[] = [];
  let tableBuffer: string[][] | null = null;
  let tableHeader = false;

  const flushTable = () => {
    if (!tableBuffer) return;
    const rows = tableBuffer;
    const head = tableHeader ? rows[0] : null;
    const body = tableHeader ? rows.slice(1) : rows;
    parts.push(
      [
        "<table>",
        head ? `<thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>` : "",
        `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>`,
        "</table>",
      ].join(""),
    );
    tableBuffer = null;
    tableHeader = false;
  };

  for (const block of blocks) {
    if (block.kind !== "table") flushTable();
    switch (block.kind) {
      case "heading":
        parts.push(`<h${block.level}>${esc(block.text)}</h${block.level}>`);
        break;
      case "paragraph": {
        const text = block.text;
        if (!text) {
          parts.push('<p class="spacer"></p>');
          break;
        }
        const body = block.runs
          .map((run) => {
            const safe = esc(run.text);
            return run.bold ? `<strong>${safe}</strong>` : run.italic ? `<em>${safe}</em>` : safe;
          })
          .join(" ");
        parts.push(`<p>${body}</p>`);
        break;
      }
      case "table":
        if (!tableBuffer) {
          tableBuffer = [];
          tableHeader = block.header;
        }
        tableBuffer.push(...block.rows);
        break;
      case "image":
        parts.push("<p>[image]</p>");
        break;
      case "pagebreak":
        parts.push('<div class="pagebreak"></div>');
        break;
    }
  }
  flushTable();
  return parts.join("");
}

export const PREVIEW_CSS = `
.doc-preview{font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.55;color:#15160f;background:#fbf9f4;padding:28px}
.doc-preview h1{font-size:24px;letter-spacing:.02em;margin:0 0 14px}
.doc-preview h2{font-size:14px;text-transform:uppercase;letter-spacing:.08em;margin:20px 0 8px;border-bottom:1px solid #d8d2c4;padding-bottom:4px}
.doc-preview h3{font-size:13px;margin:14px 0 4px}
.doc-preview p{margin:0 0 6px}
.doc-preview p.spacer{margin:0;height:6px}
.doc-preview table{width:100%;border-collapse:collapse;margin:10px 0;font-size:12px}
.doc-preview th,.doc-preview td{border:1px solid #d8d2c4;padding:6px 8px;text-align:left;vertical-align:top}
.doc-preview th{background:#f3f0e9;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.doc-preview td:last-child,.doc-preview th:last-child{text-align:right;white-space:nowrap}
.doc-preview .pagebreak{page-break-after:always}
`;

/** Full preview markup: scoped styles plus the escaped block content. */
export function blocksToPreviewHtml(blocks: DocBlock[]): string {
  return `<style>${PREVIEW_CSS}</style><div class="doc-preview">${blocksToHtml(blocks)}</div>`;
}

export function printDocument(title: string, blocks: DocBlock[]): void {
  printHtml(title, `<style>${PREVIEW_CSS}</style><div class="doc-preview">${blocksToHtml(blocks)}</div>`);
}
