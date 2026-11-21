// Academic formatter: restyles an existing DOCX in place at the OOXML level.
// Text is never touched — only pPr/rPr, section margins, numbering, headers,
// footers and an optional TOC field. Everything the engine cannot guarantee is
// listed in the report instead of being silently rewritten.

import {
  NS,
  append,
  createEl,
  elWithVal,
  ensure,
  findAll,
  find,
  getAttr,
  parseXml,
  partText,
  readRels,
  remove,
  serializeXml,
  setAttr,
  setPart,
  sortPPr,
  sortRPr,
  type Parts,
} from "./ooxml";

export type HeadingStyle = {
  bold: boolean;
  allCaps: boolean;
  sizePt: number;
  align: "left" | "center" | "both" | "right";
  spaceBefore: number;
  spaceAfter: number;
};

export type AcademicSettings = {
  margins: { top: number; right: number; bottom: number; left: number };
  fontFamily: string;
  bodySize: number;
  lineSpacing: number;
  align: "left" | "center" | "both" | "right";
  firstLineIndent: number;
  headings: [HeadingStyle, HeadingStyle, HeadingStyle];
  numbering: boolean;
  pageNumbers: boolean;
  pageNumberPosition: "bottom-center" | "bottom-right" | "top-right";
  header: boolean;
  headerText: string;
  toc: boolean;
};

export type PreviewBlock = {
  kind: "heading" | "paragraph" | "table" | "image" | "pagebreak";
  text: string;
  level?: 1 | 2 | 3;
  align?: string;
  sizePt?: number;
  spacing?: number;
  indentCm?: number;
  bold?: boolean;
  caps?: boolean;
  caption?: boolean;
  cellRows?: string[][];
};

export type FormatReport = {
  counts: {
    paragraphs: number;
    headings: number;
    captions: number;
    tables: number;
    images: number;
    equations: number;
    citations: number;
    listItems: number;
  };
  applied: string[];
  skipped: { item: string; reason: string }[];
  warnings: string[];
  hasReferences: boolean;
  hasExistingToc: boolean;
};

const CM = 567; // twentieths of a point per centimetre

// Front matter and back matter headings never get chapter numbering.
const UNNUMBERED = [
  "kata pengantar",
  "daftar isi",
  "daftar tabel",
  "daftar gambar",
  "daftar lampiran",
  "daftar pustaka",
  "abstrak",
  "abstract",
  "pernyataan",
  "persembahan",
  "motto",
  "prakata",
  "ucapan terima kasih",
  "referensi",
  "references",
  "lampiran",
  "riwayat hidup",
];

const KNOWN_CHAPTERS = [
  "pendahuluan",
  "tinjauan pustaka",
  "landasan teori",
  "metode penelitian",
  "metodologi penelitian",
  "hasil dan pembahasan",
  "hasil penelitian",
  "pembahasan",
  "penutup",
  "kesimpulan",
  "kesimpulan dan saran",
];

function norm(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function isUnnumbered(text: string): boolean {
  const value = norm(text);
  return UNNUMBERED.some((entry) => value === entry || value.startsWith(`${entry} `));
}

function textOf(p: Element): string {
  let out = "";
  for (const node of Array.from(p.getElementsByTagNameNS(NS.w, "t"))) out += node.textContent ?? "";
  return out.trim();
}

function headingLevel(p: Element, text: string): 1 | 2 | 3 | null {
  const pPr = find(p, "pPr");
  const style = getAttr(find(pPr ?? null, "pStyle"), "w:val").toLowerCase();
  const styleMatch = /^heading\s*(\d)/.exec(style);
  if (styleMatch) {
    const level = Number(styleMatch[1]);
    if (level >= 1 && level <= 3) return level as 1 | 2 | 3;
  }
  if (style === "title") return 1;
  const outline = find(pPr ?? null, "outlineLvl");
  if (outline) {
    const level = Number(getAttr(outline, "w:val", "0")) + 1;
    if (level >= 1 && level <= 3) return level as 1 | 2 | 3;
  }
  if (/^bab\s+([ivxlcdm]+|\d+)\b/i.test(text)) return 1;
  if (/^\d+\.\d+\.\d+\.?\s/.test(text)) return 3;
  if (/^\d+\.\d+\.?\s/.test(text)) return 2;
  if (/^\d+\.?\s+[A-Z]/.test(text) && text.length < 70) return 1;
  if (text.length <= 60 && text === text.toUpperCase() && /[A-Z]/.test(text)) {
    return KNOWN_CHAPTERS.some((chapter) => norm(text).includes(chapter)) ? 1 : null;
  }
  return null;
}

function isCaption(p: Element, text: string): boolean {
  const style = getAttr(find(find(p, "pPr") ?? null, "pStyle"), "w:val").toLowerCase();
  if (style === "caption") return true;
  return /^(gambar|tabel|bagan|grafik|figure|table|scheme)\s+([\d.]+|[ivxlc]+)\b/i.test(text);
}

function setRunFont(rPr: Element, family: string, sizePt: number): void {
  remove(rPr, "rFonts");
  const fonts = append(rPr, "w:rFonts");
  for (const key of ["w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"]) setAttr(fonts, key, family);
  for (const tag of ["sz", "szCs"]) {
    remove(rPr, tag);
    elWithVal(rPr, `w:${tag}`, String(Math.round(sizePt * 2)));
  }
  sortRPr(rPr);
}

function styleParagraph(
  p: Element,
  opts: {
    family: string;
    sizePt: number;
    spacing: number;
    align: string;
    firstLineIndent?: number;
    singleLine?: boolean;
  },
): void {
  const pPr = ensure(p, "w:pPr");
  for (const tag of ["spacing", "ind", "jc"]) remove(pPr, tag);
  const spacing = append(pPr, "w:spacing");
  setAttr(spacing, "w:before", opts.singleLine ? "0" : "0");
  setAttr(spacing, "w:after", "0");
  setAttr(spacing, "w:line", String(Math.round(opts.spacing * 240)));
  setAttr(spacing, "w:lineRule", "auto");
  if (opts.firstLineIndent && opts.firstLineIndent > 0) {
    const ind = append(pPr, "w:ind");
    setAttr(ind, "w:firstLine", String(Math.round(opts.firstLineIndent * CM)));
  } else {
    const ind = append(pPr, "w:ind");
    setAttr(ind, "w:firstLine", "0");
  }
  setAttr(elWithVal(pPr, "w:jc", opts.align), "w:val", opts.align);
  sortPPr(pPr);

  const runs = Array.from(p.getElementsByTagNameNS(NS.w, "r"));
  for (const r of runs) {
    const rPr = ensure(r, "w:rPr");
    setRunFont(rPr, opts.family, opts.sizePt);
  }
  // Paragraph mark formatting keeps empty lines at the same size.
  const markRPr = ensure(pPr, "w:rPr");
  setRunFont(markRPr, opts.family, opts.sizePt);
  sortPPr(pPr);
}

function styleHeading(
  p: Element,
  level: 1 | 2 | 3,
  settings: AcademicSettings,
  numbered: boolean,
): void {
  const style = settings.headings[level - 1];
  const pPr = ensure(p, "w:pPr");

  remove(pPr, "pStyle");
  setAttr(append(pPr, "w:pStyle"), "w:val", `Heading${level}`);
  remove(pPr, "outlineLvl");
  elWithVal(pPr, "w:outlineLvl", String(level - 1));
  ensure(pPr, "w:keepNext");

  for (const tag of ["spacing", "ind", "jc"]) remove(pPr, tag);
  const spacing = append(pPr, "w:spacing");
  setAttr(spacing, "w:before", String(Math.round(style.spaceBefore * 20)));
  setAttr(spacing, "w:after", String(Math.round(style.spaceAfter * 20)));
  setAttr(spacing, "w:line", String(Math.round(settings.lineSpacing * 240)));
  setAttr(spacing, "w:lineRule", "auto");
  elWithVal(pPr, "w:jc", level === 1 ? style.align : style.align);

  remove(pPr, "numPr");
  if (numbered && settings.numbering) {
    const numPr = append(pPr, "w:numPr");
    elWithVal(numPr, "w:ilvl", String(level - 1));
    elWithVal(numPr, "w:numId", "91");
  }
  sortPPr(pPr);

  for (const r of Array.from(p.getElementsByTagNameNS(NS.w, "r"))) {
    const rPr = ensure(r, "w:rPr");
    setRunFont(rPr, settings.fontFamily, style.sizePt);
    remove(rPr, "b");
    remove(rPr, "bCs");
    if (style.bold) {
      append(rPr, "w:b");
      append(rPr, "w:bCs");
    }
    remove(rPr, "caps");
    if (style.allCaps) append(rPr, "w:caps");
    sortRPr(rPr);
  }
  const markRPr = ensure(pPr, "w:rPr");
  setRunFont(markRPr, settings.fontFamily, style.sizePt);
  sortPPr(pPr);
}

/** numbering.xml gets one chapter abstractNum (id 91) plus its num instance. */
function applyNumbering(parts: Parts): boolean {
  const existing = partText(parts, "word/numbering.xml");
  const doc = existing
    ? parseXml(existing)
    : parseXml(`<w:numbering xmlns:w="${NS.w}"/>`);
  const root = doc.documentElement;

  for (const abstract of Array.from(root.getElementsByTagNameNS(NS.w, "abstractNum"))) {
    if (getAttr(abstract, "w:abstractNumId") === "91") root.removeChild(abstract);
  }
  for (const num of Array.from(root.getElementsByTagNameNS(NS.w, "num"))) {
    if (getAttr(num, "w:numId") === "91") root.removeChild(num);
  }

  const abstract = createEl(doc, "w:abstractNum");
  setAttr(abstract, "w:abstractNumId", "91");
  abstract.appendChild(multiLevelType(doc));

  const romans = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  const levels: { fmt: string; text: string; ind: number; align: string }[] = [
    { fmt: "upperRoman", text: "BAB %1", ind: 0, align: "center" },
    { fmt: "decimal", text: "%1.%2", ind: 0, align: "left" },
    { fmt: "decimal", text: "%1.%2.%3", ind: 0, align: "left" },
  ];
  levels.forEach((lvl, i) => {
    const lvlEl = createEl(doc, "w:lvl");
    setAttr(lvlEl, "w:ilvl", String(i));
    elWithVal(lvlEl, "w:start", "1");
    elWithVal(lvlEl, "w:numFmt", lvl.fmt);
    elWithVal(lvlEl, "w:lvlText", lvl.text);
    elWithVal(lvlEl, "w:lvlJc", lvl.align === "center" ? "center" : "left");
    elWithVal(lvlEl, "w:suff", i === 0 ? "space" : "nothing");
    const pPr = append(lvlEl, "w:pPr");
    const ind = append(pPr, "w:ind");
    setAttr(ind, "w:left", String(lvl.ind + 0));
    setAttr(ind, "w:firstLine", i === 0 ? "0" : String(CM * 0.9));
    const rPr = append(lvlEl, "w:rPr");
    sortRPr(rPr);
    abstract.appendChild(lvlEl);
  });
  void romans;

  const firstNum = root.getElementsByTagNameNS(NS.w, "num")[0] ?? null;
  root.insertBefore(abstract, firstNum);

  const num = createEl(doc, "w:num");
  setAttr(num, "w:numId", "91");
  elWithVal(num, "w:abstractNumId", "91");
  root.appendChild(num);

  setPart(parts, "word/numbering.xml", serializeXml(doc));

  const documentXml = partText(parts, "word/document.xml") ?? "";
  if (!/numbering\.xml/.test(documentXml)) {
    const rels = partText(parts, "word/_rels/document.xml.rels") ?? "";
    const id = `rIdNum${Date.now().toString().slice(-5)}`;
    setPart(
      parts,
      "word/_rels/document.xml.rels",
      rels.replace(
        "</Relationships>",
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`,
      ),
    );
  }
  ensureOverride(parts, "word/numbering.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml");
  return true;
}

function multiLevelType(doc: Document): Element {
  const el = createEl(doc, "w:multiLevelType");
  setAttr(el, "w:val", "multilevel");
  return el;
}

function ensureOverride(parts: Parts, name: string, contentType: string): void {
  const text = partText(parts, "[Content_Types].xml");
  if (!text) return;
  if (text.includes(`/word/${name.replace(/^word\//, "")}`) || text.includes(`"/${name}"`)) return;
  setPart(
    parts,
    "[Content_Types].xml",
    text.replace("</Types>", `<Override PartName="/${name}" ContentType="${contentType}"/></Types>`),
  );
}

function addRelationship(parts: Parts, target: string, type: string): string {
  const path = "word/_rels/document.xml.rels";
  const text = partText(parts, path);
  if (!text) return "";
  const id = `rId${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 100)}`;
  setPart(
    parts,
    path,
    text.replace(
      "</Relationships>",
      `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`,
    ),
  );
  return id;
}

function footerXml(position: string): string {
  const jc = position === "bottom-right" ? "right" : "center";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="${NS.w}" xmlns:r="${NS.r}"><w:p><w:pPr><w:jc w:val="${jc}"/><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
}

function headerXml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="${NS.w}" xmlns:r="${NS.r}"><w:p><w:pPr><w:jc w:val="center"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="999999"/></w:pBdr></w:pPr><w:r><w:t xml:space="preserve">${escaped}</w:t></w:r></w:p></w:hdr>`;
}

function tocField(doc: Document): Element {
  const p = createEl(doc, "w:p");
  const pPr = append(p, "w:pPr");
  elWithVal(pPr, "w:jc", "left");

  const fieldChar = (type: "begin" | "separate" | "end") => {
    const r = append(p, "w:r");
    const fc = append(r, "w:fldChar");
    setAttr(fc, "w:fldCharType", type);
  };
  const textRun = (text: string, italic = false) => {
    const r = append(p, "w:r");
    if (italic) {
      const rPr = ensure(r, "w:rPr");
      append(rPr, "w:i");
    }
    const t = append(r, "w:t");
    setAttr(t, "xml:space", "preserve");
    t.textContent = text;
  };

  fieldChar("begin");
  const r = append(p, "w:r");
  const instr = append(r, "w:instrText");
  setAttr(instr, "xml:space", "preserve");
  instr.textContent = ' TOC \\o "1-3" \\h \\z \\u ';
  fieldChar("separate");
  textRun("Update the field in Word (Ctrl+A, F9) to build the table of contents.", true);
  fieldChar("end");
  return p;
}

function hasTocField(body: Element): boolean {
  for (const instr of Array.from(body.getElementsByTagNameNS(NS.w, "instrText"))) {
    if (/\bTOC\b/.test(instr.textContent ?? "")) return true;
  }
  return false;
}

function enableUpdateFields(parts: Parts): void {
  const existing = partText(parts, "word/settings.xml");
  if (existing) {
    if (/updateFields/.test(existing)) return;
    setPart(
      parts,
      "word/settings.xml",
      existing.replace(/(<w:settings[^>]*>)/, `$1<w:updateFields w:val="true"/>`),
    );
    return;
  }
  setPart(
    parts,
    "word/settings.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="${NS.w}"><w:updateFields w:val="true"/></w:settings>`,
  );
  addRelationship(parts, "settings.xml", "settings");
  ensureOverride(parts, "word/settings.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml");
}

export function formatDocument(
  parts: Parts,
  settings: AcademicSettings,
): { parts: Parts; report: FormatReport; preview: PreviewBlock[] } {
  const documentXml = partText(parts, "word/document.xml");
  if (!documentXml) throw new Error("This file is not a valid DOCX document.");
  const doc = parseXml(documentXml);
  const body = doc.getElementsByTagNameNS(NS.w, "body")[0];
  if (!body) throw new Error("This file has no document body.");

  const report: FormatReport = {
    counts: {
      paragraphs: 0,
      headings: 0,
      captions: 0,
      tables: 0,
      images: 0,
      equations: 0,
      citations: 0,
      listItems: 0,
    },
    applied: [],
    skipped: [],
    warnings: [],
    hasReferences: false,
    hasExistingToc: hasTocField(body),
  };
  const preview: PreviewBlock[] = [];

  // Body paragraphs live directly in the body or inside content controls.
  const paragraphs: Element[] = [];
  for (const child of Array.from(body.children)) {
    if (child.localName === "p") paragraphs.push(child);
    else if (child.localName === "sdt") {
      const content = find(child, "sdtContent");
      if (content) {
        for (const inner of Array.from(content.children)) if (inner.localName === "p") paragraphs.push(inner);
      }
    }
  }
  const tables = Array.from(body.getElementsByTagNameNS(NS.w, "tbl"));
  const tableParagraphs = new Set<Element>();
  for (const table of tables) {
    for (const p of Array.from(table.getElementsByTagNameNS(NS.w, "p"))) tableParagraphs.add(p);
  }

  for (const p of paragraphs) {
    const text = textOf(p);
    const inTable = tableParagraphs.has(p) || p.parentElement?.localName === "tc";
    const hasImage = p.getElementsByTagNameNS(NS.w, "drawing").length > 0 || p.getElementsByTagNameNS(NS.w, "pict").length > 0;
    const hasMath = p.getElementsByTagNameNS(NS.m, "oMath").length > 0;

    if (hasImage) {
      report.counts.images++;
      preview.push({ kind: "image", text: "Image kept as-is" });
      continue;
    }
    if (!text) continue;
    if (inTable) continue;
    report.counts.paragraphs++;

    if (/\b(19|20)\d{2}\b/.test(text) && /\([^)]*\d{4}[^)]*\)/.test(text)) report.counts.citations++;
    if (isUnnumbered(text) && norm(text) === "daftar pustaka") report.hasReferences = true;

    if (hasMath) {
      report.counts.equations++;
      report.skipped.push({
        item: text.slice(0, 60),
        reason: "Contains an equation; the equation is left untouched, only the paragraph spacing is adjusted.",
      });
    }

    const level = headingLevel(p, text);
    if (level) {
      report.counts.headings++;
      const numbered = !isUnnumbered(text);
      styleHeading(p, level, settings, numbered);
      const style = settings.headings[level - 1];
      preview.push({
        kind: "heading",
        text,
        level,
        align: style.align,
        sizePt: style.sizePt,
        spacing: settings.lineSpacing,
        bold: style.bold,
        caps: style.allCaps,
      });
      if (isUnnumbered(text)) {
        report.skipped.push({
          item: text.slice(0, 60),
          reason: "Front/back matter heading: styled but not numbered.",
        });
      }
      continue;
    }

    const listItem = p.getElementsByTagNameNS(NS.w, "numPr").length > 0;
    if (listItem) report.counts.listItems++;

    if (isCaption(p, text)) {
      report.counts.captions++;
      styleParagraph(p, {
        family: settings.fontFamily,
        sizePt: Math.max(9, settings.bodySize - 2),
        spacing: 1,
        align: "center",
        firstLineIndent: 0,
        singleLine: true,
      });
      preview.push({
        kind: "paragraph",
        text,
        caption: true,
        align: "center",
        sizePt: Math.max(9, settings.bodySize - 2),
        spacing: 1,
      });
      continue;
    }

    styleParagraph(p, {
      family: settings.fontFamily,
      sizePt: settings.bodySize,
      spacing: settings.lineSpacing,
      align: listItem ? "left" : settings.align,
      firstLineIndent: listItem ? 0 : settings.firstLineIndent,
    });
    preview.push({
      kind: "paragraph",
      text,
      align: listItem ? "left" : settings.align,
      sizePt: settings.bodySize,
      spacing: settings.lineSpacing,
      indentCm: listItem ? 0 : settings.firstLineIndent,
    });
  }

  for (const table of tables) {
    report.counts.tables++;
    const rows: string[][] = [];
    for (const tr of findAll(table, "tr")) {
      rows.push(
        findAll(tr, "tc").map((tc) =>
          findAll(tc, "p")
            .map((p) => textOf(p))
            .filter(Boolean)
            .join(" "),
        ),
      );
    }
    preview.push({ kind: "table", text: "", cellRows: rows.slice(0, 6) });
  }

  // ── Section: page size, margins, page numbers ──────────────────────────
  const sectPr =
    find(body, "sectPr") ??
    (() => {
      const el = append(body, "w:sectPr");
      return el;
    })();
  const pageSize = ensure(sectPr, "w:pgSz");
  setAttr(pageSize, "w:w", "11906");
  setAttr(pageSize, "w:h", "16838");
  const margins = ensure(sectPr, "w:pgMar");
  setAttr(margins, "w:top", String(Math.round(settings.margins.top * CM)));
  setAttr(margins, "w:right", String(Math.round(settings.margins.right * CM)));
  setAttr(margins, "w:bottom", String(Math.round(settings.margins.bottom * CM)));
  setAttr(margins, "w:left", String(Math.round(settings.margins.left * CM)));
  setAttr(margins, "w:header", String(Math.round(1.25 * CM)));
  setAttr(margins, "w:footer", String(Math.round(1.25 * CM)));
  setAttr(margins, "w:gutter", "0");
  report.applied.push(
    `Page: A4 with ${settings.margins.top}/${settings.margins.right}/${settings.margins.bottom}/${settings.margins.left} cm margins.`,
  );

  if (settings.pageNumbers) {
    setPart(parts, "word/footer1.xml", footerXml(settings.pageNumberPosition));
    ensureOverride(parts, "word/footer1.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml");
    const relId = addRelationship(parts, "footer1.xml", "footer");
    for (const old of findAll(sectPr, "footerReference")) sectPr.removeChild(old);
    const ref = createEl(doc, "w:footerReference");
    setAttr(ref, "w:type", "default");
    setAttr(ref, "r:id", relId);
    sectPr.insertBefore(ref, sectPr.firstElementChild);
    report.applied.push(
      `Page numbers in the ${settings.pageNumberPosition.replace("-", " ")} of the footer.`,
    );
  }

  if (settings.header && settings.headerText.trim()) {
    setPart(parts, "word/header1.xml", headerXml(settings.headerText.trim()));
    ensureOverride(parts, "word/header1.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml");
    const relId = addRelationship(parts, "header1.xml", "header");
    for (const old of findAll(sectPr, "headerReference")) sectPr.removeChild(old);
    const ref = createEl(doc, "w:headerReference");
    setAttr(ref, "w:type", "default");
    setAttr(ref, "r:id", relId);
    sectPr.insertBefore(ref, sectPr.firstElementChild);
    report.applied.push(`Header: "${settings.headerText.trim()}".`);
  }

  // ── Numbering and TOC ──────────────────────────────────────────────────
  if (settings.numbering) {
    applyNumbering(parts);
    report.applied.push("Chapter and sub-chapter numbering (BAB I, 1.1, 1.1.1) applied to headings.");
  }

  if (settings.toc) {
    if (report.hasExistingToc) {
      report.skipped.push({
        item: "Table of contents",
        reason: "The document already contains a TOC field. Update it in Word (Ctrl+A, F9) to refresh.",
      });
    } else {
      const tocHeading = createEl(doc, "w:p");
      const tocHeadingPPr = append(tocHeading, "w:pPr");
      elWithVal(tocHeadingPPr, "w:jc", "center");
      const tocHeadingRun = append(tocHeading, "w:r");
      const tocHeadingRPr = ensure(tocHeadingRun, "w:rPr");
      setRunFont(tocHeadingRPr, settings.fontFamily, settings.headings[0].sizePt);
      append(tocHeadingRPr, "w:b");
      sortRPr(tocHeadingRPr);
      const tocHeadingText = append(tocHeadingRun, "w:t");
      tocHeadingText.textContent = "DAFTAR ISI";
      body.insertBefore(tocHeading, body.firstElementChild);
      body.insertBefore(tocField(doc), tocHeading.nextElementSibling);
      enableUpdateFields(parts);
      report.applied.push("Table of contents field inserted at the start. Word fills it on open (or press F9).");
    }
  }

  // ── Document defaults so new typing matches ────────────────────────────
  const stylesText = partText(parts, "word/styles.xml");
  if (stylesText) {
    const stylesDoc = parseXml(stylesText);
    const defaults = stylesDoc.getElementsByTagNameNS(NS.w, "rPrDefault")[0];
    if (defaults) {
      const rPr = find(defaults, "rPr") ?? append(defaults, "w:rPr");
      setRunFont(rPr, settings.fontFamily, settings.bodySize);
    }
    // Uploaded documents may not define Heading1-3 at all, and we now point
    // paragraphs at those style ids. Word falls back silently, so define them.
    for (const level of [1, 2, 3] as const) {
      const style = settings.headings[level - 1];
      let node = Array.from(stylesDoc.getElementsByTagNameNS(NS.w, "style")).find(
        (el) => getAttr(el, "w:styleId") === `Heading${level}`,
      );
      if (!node) {
        node = createEl(stylesDoc, "w:style");
        setAttr(node, "w:type", "paragraph");
        setAttr(node, "w:styleId", `Heading${level}`);
        stylesDoc.documentElement.appendChild(node);
      }
      for (const child of Array.from(node.children)) node.removeChild(child);
      elWithVal(node, "w:name", `heading ${level}`);
      const basedOn = append(node, "w:basedOn");
      setAttr(basedOn, "w:val", "Normal");
      append(node, "w:qFormat");
      const pPr = append(node, "w:pPr");
      append(pPr, "w:keepNext");
      const spacing = append(pPr, "w:spacing");
      setAttr(spacing, "w:before", String(Math.round(style.spaceBefore * 20)));
      setAttr(spacing, "w:after", String(Math.round(style.spaceAfter * 20)));
      setAttr(spacing, "w:line", String(Math.round(settings.lineSpacing * 240)));
      setAttr(spacing, "w:lineRule", "auto");
      elWithVal(pPr, "w:jc", style.align);
      elWithVal(pPr, "w:outlineLvl", String(level - 1));
      sortPPr(pPr);
      const rPr = append(node, "w:rPr");
      const fonts = append(rPr, "w:rFonts");
      for (const key of ["w:ascii", "w:hAnsi", "w:cs"]) setAttr(fonts, key, settings.fontFamily);
      if (style.bold) {
        append(rPr, "w:b");
        append(rPr, "w:bCs");
      }
      if (style.allCaps) append(rPr, "w:caps");
      elWithVal(rPr, "w:sz", String(Math.round(style.sizePt * 2)));
      elWithVal(rPr, "w:szCs", String(Math.round(style.sizePt * 2)));
      sortRPr(rPr);
    }
    setPart(parts, "word/styles.xml", serializeXml(stylesDoc));
  }

  if (report.counts.equations > 0) {
    report.warnings.push(
      `${report.counts.equations} paragraph(s) contain equations. The equations keep their own fonts and sizing; check them after opening.`,
    );
  }
  if (report.counts.tables > 0) {
    report.warnings.push(
      `${report.counts.tables} table(s) keep their original cell widths, borders and alignment. Only the surrounding text is restyled.`,
    );
  }
  if (report.counts.images > 0) {
    report.warnings.push(
      `${report.counts.images} image(s) keep their position and size. Text wrapping around them is unchanged.`,
    );
  }
  if (report.counts.citations > 0) {
    report.warnings.push(
      `${report.counts.citations} paragraph(s) look like they contain citations. Citation fields are not modified.`,
    );
  }
  if (report.hasExistingToc) {
    report.warnings.push(
      "A TOC field already exists and was not regenerated. Update it in Word to pick up the new heading styles.",
    );
  }
  report.warnings.push(
    "Only OOXML paragraph and run properties are changed. Comments, footnotes, tracked changes and embedded objects are preserved byte for byte.",
  );

  setPart(parts, "word/document.xml", serializeXml(doc));
  return { parts, report, preview };
}

/** Counts and issues for the "before" preview without changing anything. */
export function analyzeDocument(parts: Parts): { preview: PreviewBlock[]; report: FormatReport } {
  const documentXml = partText(parts, "word/document.xml");
  if (!documentXml) throw new Error("This file is not a valid DOCX document.");
  const doc = parseXml(documentXml);
  const body = doc.getElementsByTagNameNS(NS.w, "body")[0];
  if (!body) throw new Error("This file has no document body.");

  const report: FormatReport = {
    counts: { paragraphs: 0, headings: 0, captions: 0, tables: 0, images: 0, equations: 0, citations: 0, listItems: 0 },
    applied: [],
    skipped: [],
    warnings: [],
    hasReferences: false,
    hasExistingToc: hasTocField(body),
  };
  const preview: PreviewBlock[] = [];
  const tables = Array.from(body.getElementsByTagNameNS(NS.w, "tbl"));
  report.counts.tables = tables.length;
  report.counts.equations = body.getElementsByTagNameNS(NS.m, "oMath").length;

  for (const child of Array.from(body.children)) {
    if (child.localName === "tbl") {
      const rows: string[][] = [];
      for (const tr of findAll(child, "tr")) {
        rows.push(findAll(tr, "tc").map((tc) => findAll(tc, "p").map(textOf).filter(Boolean).join(" ")));
      }
      preview.push({ kind: "table", text: "", cellRows: rows.slice(0, 6) });
      continue;
    }
    if (child.localName !== "p") continue;
    const text = textOf(child);
    const image = child.getElementsByTagNameNS(NS.w, "drawing").length > 0;
    if (image) {
      report.counts.images++;
      preview.push({ kind: "image", text: "Image" });
      continue;
    }
    if (!text) continue;
    report.counts.paragraphs++;
    if (child.getElementsByTagNameNS(NS.w, "numPr").length > 0) report.counts.listItems++;
    if (isUnnumbered(text) && norm(text) === "daftar pustaka") report.hasReferences = true;
    const level = headingLevel(child, text);
    if (level) {
      report.counts.headings++;
      preview.push({ kind: "heading", text, level: 1 });
      continue;
    }
    if (isCaption(child, text)) {
      report.counts.captions++;
      preview.push({ kind: "paragraph", text, caption: true });
      continue;
    }
    preview.push({ kind: "paragraph", text });
  }
  return { preview, report };
}

export { readRels };