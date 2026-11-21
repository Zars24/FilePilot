// DOCX reader: walks word/document.xml in order and keeps text, headings, lists,
// tables, images and page breaks. Nested tables flatten into their parent cell so
// no written content is lost.

import {
  NS,
  findAll,
  find,
  getAttr,
  partText,
  parseXml,
  readRels,
  type Parts,
} from "./ooxml";
import type { DocBlock, DocRun } from "./model";

const TEXT_SKIP = new Set(["delText", "instrText"]);

type Ctx = {
  parts: Parts;
  images: Map<string, string>;
};

function runsOf(parent: Element): DocRun[] {
  const runs: DocRun[] = [];
  for (const child of Array.from(parent.children)) {
    if (child.localName === "r") {
      const rPr = find(child, "rPr");
      const bold = !!find(rPr ?? child, "b") || !!find(rPr ?? child, "bCs");
      const italic = !!find(rPr ?? child, "i") || !!find(rPr ?? child, "iCs");
      let text = "";
      for (const node of Array.from(child.children)) {
        if (node.localName === "t") text += node.textContent ?? "";
        else if (node.localName === "tab") text += "\t";
        else if (node.localName === "br" || node.localName === "cr") text += "\n";
        else if (TEXT_SKIP.has(node.localName)) continue;
      }
      // Content controls and smart tags wrap runs; recurse so hyperlink/field
      // text is not dropped.
      if (text) runs.push({ text, bold: bold || undefined, italic: italic || undefined });
    } else if (child.localName === "hyperlink" || child.localName === "smartTag" || child.localName === "sdt" || child.localName === "sdtContent" || child.localName === "fldSimple" || child.localName === "ins") {
      runs.push(...runsOf(child));
    }
  }
  return runs;
}

function headingLevel(pPr: Element | null): number | null {
  const style = getAttr(find(pPr ?? null, "pStyle"), "w:val").toLowerCase();
  const match = /^heading\s*(\d)/.exec(style);
  if (match) return Math.min(3, Math.max(1, Number(match[1])));
  if (/^title$/.test(style)) return 1;
  const outline = find(pPr ?? null, "outlineLvl");
  if (outline) return Math.min(3, Number(getAttr(outline, "w:val", "0")) + 1);
  return null;
}

function alignOf(pPr: Element | null): string | undefined {
  return getAttr(find(pPr ?? null, "jc"), "w:val") || undefined;
}

function lineSpacingOf(pPr: Element | null): number | undefined {
  const spacing = find(pPr ?? null, "spacing");
  const raw = getAttr(spacing, "w:line");
  if (!raw) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) return undefined;
  return getAttr(spacing, "w:lineRule", "auto") === "auto" ? value / 240 : undefined;
}

function sizeOf(rPr: Element | null): number | undefined {
  const raw = getAttr(find(rPr ?? null, "sz"), "w:val");
  const value = raw ? Number(raw) / 2 : undefined;
  return value && Number.isFinite(value) ? value : undefined;
}

function listOf(pPr: Element | null): DocBlock extends never ? never : { level: number; ordered: boolean } | undefined {
  const numPr = find(pPr ?? null, "numPr");
  if (!numPr) return undefined;
  const level = Number(getAttr(find(numPr, "ilvl"), "w:val", "0"));
  const id = getAttr(find(numPr, "numId"), "w:val", "");
  const ordered = id !== "" && id !== "0";
  return { level: Number.isFinite(level) ? level : 0, ordered };
}

function paragraphBlock(p: Element, ctx: Ctx): DocBlock[] {
  const pPr = find(p, "pPr");
  const runs = runsOf(p);

  // An image paragraph rendering yields an image block plus any caption text.
  const drawing = p.getElementsByTagNameNS(NS.w, "drawing")[0] ?? p.getElementsByTagNameNS(NS.w, "pict")[0];
  const blocks: DocBlock[] = [];
  if (drawing) {
    const blip = drawing.getElementsByTagNameNS(NS.a, "blip")[0];
    const embed = getAttr(blip ?? null, "r:embed");
    const target = ctx.images.get(embed);
    const bytes = target ? ctx.parts.get(target) : undefined;
    if (bytes && target) {
      blocks.push({
        kind: "image",
        data: bytes,
        mime: mimeFor(target),
        alt: drawing.getElementsByTagNameNS(NS.wp, "docPr")[0]?.getAttribute("descr") ?? undefined,
      });
    }
  }

  const text = runs.map((r) => r.text).join("").trim();
  const isCaption = /^caption$/i.test(getAttr(find(pPr ?? null, "pStyle"), "w:val"));
  const level = headingLevel(pPr);
  if (level && text) {
    blocks.push({ kind: "heading", level: level as 1 | 2 | 3, text, runs });
  } else if (text) {
    blocks.push({
      kind: "paragraph",
      text,
      runs,
      list: listOf(pPr),
      caption: isCaption || undefined,
      orig: {
        align: alignOf(pPr),
        lineSpacing: lineSpacingOf(pPr),
        sizePt: runs.length ? sizeOf(find(find(p, "r") ?? p, "rPr")) : undefined,
      },
    });
  }

  if (p.getElementsByTagNameNS(NS.w, "br").length > 0 && blocks.length === 0) {
    const br = find(p, "r") && p.getElementsByTagNameNS(NS.w, "br")[0];
    if (br && getAttr(br, "w:type") === "page") blocks.push({ kind: "pagebreak" });
  }
  return blocks;
}

function mimeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "gif") return "image/gif";
  if (ext === "svg") return "image/svg+xml";
  if (ext === "bmp") return "image/bmp";
  return "image/png";
}

function cellText(tc: Element): string {
  const parts = findAll(tc, "p")
    .map((p) => runsOf(p).map((r) => r.text).join("").trim())
    .filter(Boolean);
  // Nested tables keep their rows as extra lines so the data stays visible.
  for (const nested of findAll(tc, "tbl")) {
    for (const row of tableRows(nested)) parts.push(row.filter(Boolean).join(" | "));
  }
  return parts.join("\n");
}

function tableRows(tbl: Element): string[][] {
  const rows: string[][] = [];
  for (const tr of findAll(tbl, "tr")) {
    const row: string[] = [];
    for (const tc of findAll(tr, "tc")) {
      const span = Number(getAttr(find(find(tc, "tcPr") ?? tc, "gridSpan"), "w:val", "1"));
      row.push(cellText(tc));
      for (let i = 1; i < span; i++) row.push("");
    }
    if (row.length) rows.push(row);
  }
  return rows;
}

function tableBlock(tbl: Element): DocBlock {
  const rows = tableRows(tbl);
  const firstRow = findAll(tbl, "tr")[0];
  const header = !!find(find(firstRow ?? tbl, "trPr") ?? tbl, "tblHeader");
  return { kind: "table", rows, header };
}

export function readDocx(parts: Parts): DocBlock[] {
  const text = partText(parts, "word/document.xml");
  if (!text) throw new Error("This file is not a valid DOCX document.");
  const doc = parseXml(text);
  const body = doc.getElementsByTagNameNS(NS.w, "body")[0];
  if (!body) throw new Error("This file has no document body.");

  const ctx: Ctx = {
    parts,
    images: readRels(parts, "word/_rels/document.xml.rels", "word"),
  };

  const blocks: DocBlock[] = [];
  for (const child of Array.from(body.children)) {
    if (child.localName === "p") blocks.push(...paragraphBlock(child, ctx));
    else if (child.localName === "tbl") blocks.push(tableBlock(child));
    else if (child.localName === "sdt") {
      const content = find(child, "sdtContent");
      if (content) {
        for (const inner of Array.from(content.children)) {
          if (inner.localName === "p") blocks.push(...paragraphBlock(inner, ctx));
          else if (inner.localName === "tbl") blocks.push(tableBlock(inner));
        }
      }
    }
  }
  return blocks;
}