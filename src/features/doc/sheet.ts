// XLSX reader/writer. Reading keeps every sheet as a table block; writing emits
// a minimal single-sheet workbook with inline strings, which Excel, LibreOffice
// and Google Sheets all open.

import {
  NS,
  findAll,
  find,
  getAttr,
  parseXml,
  partText,
  readRels,
  type Parts,
} from "./ooxml";
import type { DocBlock } from "./model";

function columnIndex(ref: string): number {
  const letters = /^[A-Z]+/i.exec(ref)?.[0]?.toUpperCase() ?? "A";
  let index = 0;
  for (const ch of letters) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

function sharedStrings(parts: Parts): string[] {
  const text = partText(parts, "xl/sharedStrings.xml");
  if (!text) return [];
  const doc = parseXml(text);
  return Array.from(doc.getElementsByTagNameNS(NS.s, "si")).map((si) =>
    Array.from(si.getElementsByTagNameNS(NS.s, "t"))
      .map((t) => t.textContent ?? "")
      .join(""),
  );
}

function sheetRows(parts: Parts, path: string, shared: string[]): string[][] {
  const text = partText(parts, path);
  if (!text) return [];
  const doc = parseXml(text);
  const rows: string[][] = [];
  for (const row of Array.from(doc.getElementsByTagNameNS(NS.s, "row"))) {
    const cells: string[] = [];
    for (const cell of Array.from(row.getElementsByTagNameNS(NS.s, "c"))) {
      const col = columnIndex(cell.getAttribute("r") ?? "A1");
      const type = cell.getAttribute("t") ?? "n";
      let value = "";
      if (type === "inlineStr") {
        value = Array.from(cell.getElementsByTagNameNS(NS.s, "t"))
          .map((t) => t.textContent ?? "")
          .join("");
      } else {
        const v = cell.getElementsByTagNameNS(NS.s, "v")[0]?.textContent ?? "";
        value = type === "s" ? (shared[Number(v)] ?? "") : v;
      }
      while (cells.length < col) cells.push("");
      cells[col] = value;
    }
    rows.push(cells);
  }
  return rows;
}

export type SheetTable = { name: string; rows: string[][] };

export function readXlsx(parts: Parts): SheetTable[] {
  const shared = sharedStrings(parts);
  const rels = readRels(parts, "xl/_rels/workbook.xml.rels", "xl");
  const workbook = partText(parts, "xl/workbook.xml");
  if (!workbook) throw new Error("This file is not a valid XLSX workbook.");
  const doc = parseXml(workbook);
  const sheets: SheetTable[] = [];
  for (const sheet of Array.from(doc.getElementsByTagNameNS(NS.s, "sheet"))) {
    const rid = getAttr(sheet, "r:id");
    const path = rels.get(rid);
    if (!path) continue;
    sheets.push({ name: sheet.getAttribute("name") ?? `Sheet ${sheets.length + 1}`, rows: sheetRows(parts, path, shared) });
  }
  return sheets;
}

export function xlsxToBlocks(parts: Parts): DocBlock[] {
  const sheets = readXlsx(parts);
  const blocks: DocBlock[] = [];
  sheets.forEach((sheet, index) => {
    if (sheets.length > 1 || sheet.name) {
      blocks.push({
        kind: "heading",
        level: 2,
        text: sheet.name,
        runs: [{ text: sheet.name, bold: true }],
      });
    }
    if (sheet.rows.length) blocks.push({ kind: "table", rows: sheet.rows, header: true });
    if (index < sheets.length - 1) blocks.push({ kind: "pagebreak" });
  });
  return blocks;
}

// ── Writer ────────────────────────────────────────────────────────────────

const CT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${NS.ct}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

const WORKBOOK = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="${NS.s}" xmlns:r="${NS.r}"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>`;

const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${NS.s}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

function columnName(index: number): string {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function sheetXml(rows: readonly (readonly string[])[]): string {
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((value, c) => {
          const ref = `${columnName(c)}${r + 1}`;
          const style = r === 0 ? ' s="1"' : "";
          if (value === "") return "";
          const numeric = /^-?\d+(\.\d+)?$/.test(value);
          if (numeric) return `<c r="${ref}"${style}><v>${value}</v></c>`;
          return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="${NS.s}"><sheetData>${body}</sheetData></worksheet>`;
}

export function buildXlsx(rows: readonly (readonly string[])[]): Parts {
  const parts: Parts = new Map();
  const enc = new TextEncoder();
  parts.set("[Content_Types].xml", enc.encode(CT));
  parts.set("_rels/.rels", enc.encode(ROOT_RELS));
  parts.set("xl/workbook.xml", enc.encode(WORKBOOK));
  parts.set("xl/_rels/workbook.xml.rels", enc.encode(WORKBOOK_RELS));
  parts.set("xl/styles.xml", enc.encode(STYLES));
  parts.set("xl/worksheets/sheet1.xml", enc.encode(sheetXml(rows)));
  return parts;
}

export function rowsFromBlocks(blocks: readonly DocBlock[]): string[][] {
  const rows: string[][] = [];
  for (const block of blocks) {
    if (block.kind === "table") rows.push(...block.rows);
    else if (block.kind === "heading" || block.kind === "paragraph") rows.push([block.text]);
  }
  return rows;
}

export { findAll, find };