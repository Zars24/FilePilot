// Flow layout writer: turns DocBlocks into a PDF using pdf-lib standard fonts
// (no font files ship with the app). Standard fonts cover WinAnsi only, so
// characters outside that set become "?" and the caller reports it.
import type { PDFDocument, PDFFont, PDFImage } from "pdf-lib";
import type { DocBlock, DocRun } from "./model";

type Family = "helvetica" | "times" | "courier";

export type PdfFlowOptions = {
  family?: Family;
  baseSize?: number;
  lineSpacing?: number;
  margin?: number;
  pageNumbers?: boolean;
  title?: string;
  /** Landscape A4, for wide tables and slides. */
  landscape?: boolean;
};

const A4_W = 595.28;
const A4_H = 841.89;
const WINANSI = /^[\t\n\r\u0020-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2020-\u2022\u2026\u20ac\u2122\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192]$/;
const SPACE = 0.28;

export function isWinAnsiSafe(text: string): boolean {
  for (const ch of text) if (!WINANSI.test(ch)) return false;
  return true;
}

export function sanitizeText(text: string): string {
  let out = "";
  for (const ch of text) out += WINANSI.test(ch) ? ch : "?";
  return out;
}

type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont };
type Word = { text: string; bold: boolean; italic: boolean };

export async function blocksToPdf(blocks: DocBlock[], options: PdfFlowOptions = {}): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const family = options.family ?? "helvetica";
  const size = options.baseSize ?? 11;
  const spacing = options.lineSpacing ?? 1.5;
  const margin = options.margin ?? 56;
  const PAGE_W = options.landscape ? A4_H : A4_W;
  const PAGE_H = options.landscape ? A4_W : A4_H;
  const width = PAGE_W - margin * 2;
  const step = size * (0.32 + spacing * 0.62);

  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc, family, StandardFonts);
  const images = new Map<Uint8Array, PDFImage>();

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - margin;
  let firstOnPage = true;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - margin;
    firstOnPage = true;
  };
  const need = (height: number) => {
    if (y - height < margin) newPage();
  };
  const fontFor = (w: Word) => (w.bold ? fonts.bold : w.italic ? fonts.italic : fonts.regular);
  const measure = (w: Word, px: number) => fontFor(w).widthOfTextAtSize(sanitizeText(w.text), px);

  const wrap = (runs: DocRun[], px: number, avail: number): Word[][] => {
    const words: Word[] = [];
    for (const run of runs) {
      for (const piece of run.text.split(/\s+/).filter(Boolean)) {
        words.push({ text: piece, bold: !!run.bold, italic: !!run.italic });
      }
    }
    const lines: Word[][] = [];
    let line: Word[] = [];
    let used = 0;
    for (const word of words) {
      const w = measure(word, px);
      const gap = line.length ? SPACE * px : 0;
      if (line.length && used + gap + w > avail) {
        lines.push(line);
        line = [word];
        used = w;
      } else {
        line.push(word);
        used += gap + w;
      }
    }
    if (line.length) lines.push(line);
    return lines;
  };

  const drawRuns = (runs: DocRun[], px: number, indent = 0, gapAfter = 0): void => {
    const lineHeight = px * (0.32 + spacing * 0.62);
    for (const line of wrap(runs, px, width - indent)) {
      need(lineHeight);
      y -= lineHeight;
      firstOnPage = false;
      let x = margin + indent;
      for (const [i, word] of line.entries()) {
        if (i > 0) x += SPACE * px;
        const text = sanitizeText(word.text);
        page.drawText(text, { x, y, size: px, font: fontFor(word) });
        x += fontFor(word).widthOfTextAtSize(text, px);
      }
    }
    y -= gapAfter;
  };

  const drawTable = (rows: string[][], header: boolean) => {
    if (!rows.length) return;
    const cols = Math.max(...rows.map((r) => r.length));
    const colWidth = width / cols;
    const lineHeight = size * 1.35;
    const pad = 4;
    const border = rgb(0.62, 0.6, 0.55);

    for (const [index, row] of rows.entries()) {
      const cells = Array.from({ length: cols }, (_, i) => sanitizeText(row[i] ?? ""));
      const lines = cells.map((cell) => wrapCell(cell, colWidth - pad * 2));
      const rowHeight = Math.max(...lines.map((l) => l.length)) * lineHeight + pad * 2;
      need(rowHeight);
      const top = y - rowHeight;
      for (const [i, cellLines] of lines.entries()) {
        const rectX = margin + i * colWidth;
        page.drawRectangle({
          x: rectX,
          y: top,
          width: colWidth,
          height: rowHeight,
          borderColor: border,
          borderWidth: 0.5,
        });
        let textY = top + rowHeight - pad - lineHeight + 3;
        const bold = header && index === 0;
        for (const line of cellLines) {
          page.drawText(line, {
            x: rectX + pad,
            y: textY,
            size,
            font: bold ? fonts.bold : fonts.regular,
          });
          textY -= lineHeight;
        }
      }
      y = top;
      firstOnPage = false;
    }
  };

  for (const block of blocks) {
    switch (block.kind) {
      case "heading": {
        const px = block.level === 1 ? size * 1.6 : block.level === 2 ? size * 1.3 : size * 1.12;
        if (!firstOnPage) y -= px * 0.6;
        drawRuns(
          block.runs.map((r) => ({ ...r, bold: true })),
          px,
          block.level === 1 ? 0 : 0,
          px * 0.35,
        );
        break;
      }
      case "paragraph": {
        const indent = block.list ? 20 * (block.list.level + 1) : 0;
        const runs: DocRun[] = block.list
          ? [{ text: "• " }, ...block.runs]
          : block.runs;
        drawRuns(runs, size, indent, size * 0.35);
        break;
      }
      case "table":
        y -= size * 0.4;
        drawTable(block.rows, block.header);
        y -= size * 0.6;
        break;
      case "image": {
        try {
          const image = await embedImage(doc, block.data, block.mime, images);
          const scaled = image.scaleToFit(width, PAGE_H - margin * 2 - size);
          need(scaled.height + 8);
          y -= scaled.height;
          page.drawImage(image, {
            x: margin + (width - scaled.width) / 2,
            y,
            width: scaled.width,
            height: scaled.height,
          });
          y -= 12;
          firstOnPage = false;
        } catch {
          drawRuns([{ text: "[image could not be embedded]", italic: true }], size);
        }
        break;
      }
      case "pagebreak":
        newPage();
        break;
    }
  }

  void step;

  if (options.pageNumbers) {
    const pages = doc.getPages();
    pages.forEach((p, i) => {
      const text = String(i + 1);
      const w = fonts.regular.widthOfTextAtSize(text, 9);
      p.drawText(text, { x: (PAGE_W - w) / 2, y: margin / 2, size: 9, font: fonts.regular });
    });
  }

  if (options.title) doc.setTitle(sanitizeText(options.title));
  return doc.save();
}

async function loadFonts(
  doc: PDFDocument,
  family: Family,
  StandardFonts: typeof import("pdf-lib").StandardFonts,
): Promise<Fonts> {
  const names =
    family === "times"
      ? [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic]
      : family === "courier"
        ? [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique]
        : [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique];
  const [regular, bold, italic] = await Promise.all(names.map((n) => doc.embedFont(n)));
  return { regular, bold, italic };
}

async function embedImage(
  doc: PDFDocument,
  data: Uint8Array,
  mime: string,
  cache: Map<Uint8Array, PDFImage>,
): Promise<PDFImage> {
  const cached = cache.get(data);
  if (cached) return cached;
  const image = mime === "image/jpeg" ? await doc.embedJpg(data) : await doc.embedPng(data);
  cache.set(data, image);
  return image;
}

function wrapCell(text: string, avail: number): string[] {
  if (!text) return [""];
  const perLine = Math.max(1, Math.floor(avail / 5.2));
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    let line = "";
    for (const word of raw.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length > perLine && line) {
        out.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    out.push(line);
  }
  return out;
}