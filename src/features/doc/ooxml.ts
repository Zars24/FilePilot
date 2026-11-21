// Minimal OOXML plumbing shared by every Office tool: ZIP parts, namespace
// aware DOM helpers and schema-order helpers. Word rejects elements that are
// out of sequence, so pPr/rPr children are re-sorted after edits.
import { unzipSync, zipSync } from "fflate";

export const NS = {
  w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rel: "http://schemas.openxmlformats.org/package/2006/relationships",
  ct: "http://schemas.openxmlformats.org/package/2006/content-types",
  a: "http://schemas.openxmlformats.org/drawingml/2006/main",
  s: "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  wp: "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
  m: "http://schemas.openxmlformats.org/officeDocument/2006/math",
  v: "urn:schemas-microsoft-com:vml",
  mc: "http://schemas.openxmlformats.org/markup-compatibility/2006",
  p: "http://schemas.openxmlformats.org/presentationml/2006/main",
} as const;

export type Parts = Map<string, Uint8Array>;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

export function readZip(data: ArrayBuffer): Parts {
  const parts: Parts = new Map();
  for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(data)))) {
    parts.set(name.replace(/^\//, ""), bytes);
  }
  return parts;
}

export function writeZip(parts: Parts, mime: string): Blob {
  const entries: Record<string, Uint8Array> = {};
  for (const [name, bytes] of parts) entries[name] = bytes;
  const zip = zipSync(entries, { level: 6 });
  return new Blob([zip], { type: mime });
}

export function partText(parts: Parts, name: string): string | null {
  const bytes = parts.get(name);
  return bytes ? decoder.decode(bytes) : null;
}

export function setPart(parts: Parts, name: string, text: string): void {
  parts.set(name, encoder.encode(text));
}

export function copyPart(parts: Parts, from: string, to: string): boolean {
  const bytes = parts.get(from);
  if (!bytes) return false;
  parts.set(to, bytes);
  return true;
}

export function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new Error("A file inside the document is not valid XML.");
  }
  return doc;
}

export function serializeXml(doc: Document): string {
  const body = new XMLSerializer().serializeToString(doc);
  return body.startsWith("<?xml")
    ? body
    : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`;
}

export function blankDocument(rootQName: string, extraDecls = ""): Document {
  const prefix = rootQName.split(":")[0];
  const ns = NS[prefix as keyof typeof NS];
  return parseXml(
    `<${rootQName} xmlns:${prefix}="${ns}" xmlns:r="${NS.r}" xmlns:a="${NS.a}" xmlns:wp="${NS.wp}" xmlns:m="${NS.m}"${extraDecls}></${rootQName}>`,
  );
}

export function createEl(doc: Document, qname: string): Element {
  const prefix = qname.includes(":") ? qname.slice(0, qname.indexOf(":")) : "";
  const ns = (NS as Record<string, string>)[prefix];
  return ns ? doc.createElementNS(ns, qname) : doc.createElement(qname);
}

export function append(parent: Element, qname: string): Element {
  const child = createEl(parent.ownerDocument, qname);
  parent.appendChild(child);
  return child;
}

// Prefixes are producer-specific: Word writes `w:p`, others use a default
// namespace. Match on the namespace URI so both forms resolve.
function sameName(el: Element, local: string, prefix: string): boolean {
  if (el.localName !== local) return false;
  if (!prefix) return true;
  const ns = (NS as Record<string, string>)[prefix];
  return el.prefix === prefix || (!!ns && el.namespaceURI === ns);
}

export function find(parent: Element | null | undefined, local: string, prefix = "w"): Element | null {
  if (!parent) return null;
  for (const child of Array.from(parent.children)) {
    if (sameName(child, local, prefix)) return child;
  }
  return null;
}

export function findAll(parent: Element | null | undefined, local: string, prefix = "w"): Element[] {
  if (!parent) return [];
  return Array.from(parent.children).filter((child) => sameName(child, local, prefix));
}

export function ensure(parent: Element, qname: string): Element {
  const [prefix, local] = qname.includes(":") ? qname.split(":") : ["", qname];
  return find(parent, local, prefix) ?? append(parent, qname);
}

export function remove(parent: Element, local: string, prefix = "w"): void {
  for (const child of findAll(parent, local, prefix)) parent.removeChild(child);
}

export function setAttr(el: Element, qname: string, value: string): void {
  const prefix = qname.includes(":") ? qname.slice(0, qname.indexOf(":")) : "";
  const ns = (NS as Record<string, string>)[prefix] ?? null;
  if (ns) el.setAttributeNS(ns, qname, value);
  else el.setAttribute(qname, value);
}

export function getAttr(el: Element | null, qname: string, fallback = ""): string {
  if (!el) return fallback;
  const prefix = qname.includes(":") ? qname.slice(0, qname.indexOf(":")) : "";
  const ns = (NS as Record<string, string>)[prefix] ?? null;
  const value = ns ? el.getAttributeNS(ns, qname.slice(qname.indexOf(":") + 1)) : el.getAttribute(qname);
  return value ?? fallback;
}

export function elWithVal(parent: Element, qname: string, val: string): Element {
  const el = append(parent, qname);
  setAttr(el, "w:val", val);
  return el;
}

const PPR_ORDER = [
  "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl",
  "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens",
  "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE",
  "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind",
  "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection",
  "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr",
  "sectPr", "pPrChange",
];

const RPR_ORDER = [
  "rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike",
  "dstrike", "outline", "shadow", "emboss", "imprint", "noProof", "snapToGrid",
  "vanish", "webHidden", "color", "spacing", "w", "kern", "position", "sz",
  "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText", "vertAlign",
  "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath",
];

function sortChildren(parent: Element, order: readonly string[]): void {
  const children = Array.from(parent.children);
  const rank = (el: Element) => {
    const i = order.indexOf(el.localName);
    return i === -1 ? order.length : i;
  };
  children
    .map((el, i) => ({ el, i, r: rank(el) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .forEach(({ el }) => parent.appendChild(el));
}

export function sortPPr(pPr: Element): void {
  sortChildren(pPr, PPR_ORDER);
}

export function sortRPr(rPr: Element): void {
  sortChildren(rPr, RPR_ORDER);
}

/** Relationship id -> part path map from a `.rels` document. */
export function readRels(parts: Parts, relsPath: string, baseDir: string): Map<string, string> {
  const map = new Map<string, string>();
  const text = partText(parts, relsPath);
  if (!text) return map;
  const doc = parseXml(text);
  for (const rel of Array.from(doc.getElementsByTagName("Relationship"))) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target") ?? "";
    if (!id || !target || rel.getAttribute("TargetMode") === "External") continue;
    map.set(id, resolvePath(baseDir, target));
  }
  return map;
}

export function resolvePath(baseDir: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const stack = baseDir.split("/").filter(Boolean);
  for (const segment of target.split("/")) {
    if (segment === "..") stack.pop();
    else if (segment && segment !== ".") stack.push(segment);
  }
  return stack.join("/");
}

export function displayName(qname: string): string {
  return qname.includes(":") ? qname.split(":")[1] : qname;
}