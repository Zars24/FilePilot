// PPTX reader: one page break per slide, each text frame becomes a paragraph and
// the first text frame becomes the slide heading. Speaker notes are ignored.

import { NS, parseXml, partText, readRels, type Parts } from "./ooxml";
import type { DocBlock, DocRun } from "./model";

type SlideRef = { path: string; name: string };

function slidePaths(parts: Parts): SlideRef[] {
  const presentation = partText(parts, "ppt/presentation.xml");
  if (!presentation) throw new Error("This file is not a valid PPTX presentation.");
  const rels = readRels(parts, "ppt/_rels/presentation.xml.rels", "ppt");
  const doc = parseXml(presentation);
  const list: SlideRef[] = [];
  for (const slide of Array.from(doc.getElementsByTagNameNS(NS.p, "sldId"))) {
    const rid = slide.getAttributeNS(NS.r, "id") ?? slide.getAttribute("r:id") ?? "";
    const path = rels.get(rid);
    if (path) list.push({ path, name: `Slide ${list.length + 1}` });
  }
  return list;
}

function shapeText(sp: Element): DocRun[][] {
  const paragraphs: DocRun[][] = [];
  for (const p of Array.from(sp.getElementsByTagNameNS(NS.a, "p"))) {
    const runs: DocRun[] = [];
    for (const r of Array.from(p.getElementsByTagNameNS(NS.a, "r"))) {
      const text = r.getElementsByTagNameNS(NS.a, "t")[0]?.textContent ?? "";
      if (!text) continue;
      const rPr = r.getElementsByTagNameNS(NS.a, "rPr")[0];
      const bold = rPr?.getAttribute("b") === "1" || undefined;
      runs.push({ text, bold });
    }
    if (runs.length) paragraphs.push(runs);
  }
  return paragraphs;
}

export function readPptx(parts: Parts): DocBlock[] {
  const blocks: DocBlock[] = [];
  const slides = slidePaths(parts);

  for (const [index, slide] of slides.entries()) {
    const text = partText(parts, slide.path);
    if (!text) continue;
    const doc = parseXml(text);
    if (index > 0) blocks.push({ kind: "pagebreak" });

    const shapes = Array.from(doc.getElementsByTagNameNS(NS.p, "sp"));
    let headingDone = false;
    for (const shape of shapes) {
      for (const runs of shapeText(shape)) {
        const text = runs.map((r) => r.text).join("").trim();
        if (!text) continue;
        if (!headingDone) {
          blocks.push({ kind: "heading", level: 1, text, runs: runs.map((r) => ({ ...r, bold: true })) });
          headingDone = true;
        } else {
          blocks.push({ kind: "paragraph", text, runs });
        }
      }
    }

    if (!headingDone) blocks.push({ kind: "paragraph", text: slide.name, runs: [{ text: slide.name }] });

    for (const pic of Array.from(doc.getElementsByTagNameNS(NS.p, "pic"))) {
      const blip = pic.getElementsByTagNameNS(NS.a, "blip")[0];
      const embed = blip?.getAttributeNS(NS.r, "embed") ?? "";
      if (!embed) continue;
      const relsPath = slide.path.replace(/slides\/([^/]+)$/, "slides/_rels/$1.rels");
      const rels = readRels(parts, relsPath, "ppt/slides");
      const target = rels.get(embed);
      const bytes = target ? parts.get(target) : undefined;
      if (!target || !bytes) continue;
      const ext = target.split(".").pop()?.toLowerCase();
      blocks.push({
        kind: "image",
        data: bytes,
        mime: ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "gif" ? "image/gif" : "image/png",
      });
    }
  }

  return blocks;
}

export function pptxText(parts: Parts): string {
  return readPptx(parts)
    .filter((b): b is Extract<DocBlock, { kind: "heading" | "paragraph" }> => b.kind === "heading" || b.kind === "paragraph")
    .map((b) => b.text)
    .join("\n");
}