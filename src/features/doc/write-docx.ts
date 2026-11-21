// DOCX writer: builds a complete, minimal OOXML package from DocBlocks.
// Used by PDF→Word, CSV→Word style flows and the Markdown/text writers. No docx
// library is involved — Word only needs the parts below plus correct rels.

import { NS, writeZip, type Parts } from "./ooxml";
import type { DocBlock } from "./model";

const CT_HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="${NS.ct}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${NS.rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${NS.w}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="180"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/><w:spacing w:before="60" w:after="180"/></w:pPr><w:rPr><w:i/><w:sz w:val="20"/></w:rPr></w:style>
</w:styles>`;

const NUMBERING = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="${NS.w}">
<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>
${bulletLevels()}
</w:abstractNum>
<w:abstractNum w:abstractNumId="2"><w:multiLevelType w:val="hybridMultilevel"/>
${decimalLevels()}
</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
<w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;

function bulletLevels(): string {
  return [0, 1, 2].map((i) => `
<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="${i === 0 ? "\u2022" : i === 1 ? "\u25e6" : "\u25aa"}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr></w:lvl>`).join("");
}

function decimalLevels(): string {
  const texts = ["%1.", "%1.%2.", "%1.%2.%3."];
  return [0, 1, 2].map((i) => `
<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="${texts[i]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

/** Integer pixel size of common raster formats, or null when unknown. */
function imageSize(data: Uint8Array): { w: number; h: number } | null {
  if (data.length > 24 && data[0] === 0x89 && data[1] === 0x50) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    return { w: view.getUint32(16), h: view.getUint32(20) };
  }
  if (data.length > 10 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = data[i + 1];
      const length = (data[i + 2] << 8) | data[i + 3];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { h: (data[i + 5] << 8) | data[i + 6], w: (data[i + 7] << 8) | data[i + 8] };
      }
      i += 2 + length;
    }
  }
  return null;
}

type Media = { id: string; name: string; bytes: Uint8Array; mime: string };

function paragraphXml(
  pPr: string,
  runs: { text: string; bold?: boolean; italic?: boolean }[],
): string {
  const body = runs
    .map((run) => {
      const rPr = `${run.bold ? "<w:b/>" : ""}${run.italic ? "<w:i/>" : ""}`;
      const pieces = run.text.split("\n");
      const inner = pieces
        .map((piece, i) => `${i > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${escapeXml(piece)}</w:t>`)
        .join("");
      return `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}${inner}</w:r>`;
    })
    .join("");
  return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ""}${body}</w:p>`;
}

function tableXml(rows: string[][], header: boolean): string {
  const cols = Math.max(...rows.map((r) => r.length), 1);
  const width = Math.floor(9360 / cols);
  const grid = Array.from({ length: cols }, () => `<w:gridCol w:w="${width}"/>`).join("");
  const body = rows
    .map(
      (row) =>
        `<w:tr>${Array.from({ length: cols }, (_, i) => {
          const cell = row[i] ?? "";
          const runs = cell.split("\n").map((line) => ({ text: line }));
          return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraphXml(
            `<w:spacing w:after="0"/>${header ? "" : ""}`,
            runs,
          )}</w:tc>`;
        }).join("")}</w:tr>`,
    )
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`)
    .join("")}</w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>`;
}

export function buildDocx(blocks: readonly DocBlock[], title?: string): Parts {
  const media: Media[] = [];
  const paragraphs: string[] = [];

  for (const block of blocks) {
    switch (block.kind) {
      case "heading":
        paragraphs.push(
          paragraphXml(
            `<w:pStyle w:val="Heading${block.level}"/>`,
            block.runs.length ? block.runs : [{ text: block.text }],
          ),
        );
        break;
      case "paragraph": {
        const pPr = [
          block.list ? `<w:numPr><w:ilvl w:val="${Math.min(2, block.list.level)}"/><w:numId w:val="${block.list.ordered ? 2 : 1}"/></w:numPr>` : "",
          block.caption ? `<w:pStyle w:val="Caption"/>` : "",
        ].join("");
        paragraphs.push(paragraphXml(pPr, block.runs.length ? block.runs : [{ text: block.text }]));
        break;
      }
      case "table":
        paragraphs.push(tableXml(block.rows, block.header));
        break;
      case "image": {
        const size = imageSize(block.data) ?? { w: 800, h: 600 };
        const maxW = 540;
        const scale = Math.min(1, maxW / size.w);
        const w = Math.round(size.w * scale);
        const h = Math.round(size.h * scale);
        const ext = block.mime.includes("jpeg") ? "jpeg" : block.mime.includes("gif") ? "gif" : "png";
        const id = `rIdImg${media.length + 1}`;
        const name = `image${media.length + 1}.${ext}`;
        media.push({ id, name, bytes: block.data, mime: block.mime });
        paragraphs.push(
          `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${Math.round(
            w * 9525,
          )}" cy="${Math.round(h * 9525)}"/><wp:docPr id="${media.length}" name="Picture ${media.length}"/><a:graphic xmlns:a="${NS.a}"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${media.length}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(
            w * 9525,
          )}" cy="${Math.round(h * 9525)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`,
        );
        break;
      }
      case "pagebreak":
        paragraphs.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
        break;
    }
  }

  const section = `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`;
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${NS.w}" xmlns:r="${NS.r}" xmlns:wp="${NS.wp}" xmlns:a="${NS.a}"><w:body>${paragraphs.join(
    "",
  )}${section}</w:body></w:document>`;

  const rels = [
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>`,
    ...media.map(
      (m) =>
        `<Relationship Id="${m.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`,
    ),
  ].join("");

  const enc = new TextEncoder();
  const parts: Parts = new Map();
  parts.set("[Content_Types].xml", enc.encode(CT_HEAD.replace("</Types>", `${media
    .map((m) => `<Override PartName="/word/media/${m.name}" ContentType="${m.mime}"/>`)
    .join("")}</Types>`)));
  parts.set("_rels/.rels", enc.encode(ROOT_RELS));
  parts.set("word/document.xml", enc.encode(documentXml));
  parts.set(
    "word/_rels/document.xml.rels",
    enc.encode(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${NS.rel}">${rels}</Relationships>`,
    ),
  );
  parts.set("word/styles.xml", enc.encode(STYLES));
  parts.set("word/numbering.xml", enc.encode(NUMBERING));
  for (const item of media) parts.set(`word/media/${item.name}`, item.bytes);

  if (title) {
    parts.set(
      "docProps/core.xml",
      enc.encode(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(
          title,
        )}</dc:title></cp:coreProperties>`,
      ),
    );
  }

  void writeZip;
  return parts;
}

export function docxBlob(parts: Parts): Blob {
  return writeZip(parts, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
}