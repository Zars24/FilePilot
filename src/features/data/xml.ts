// XML pretty-printer. Hand-written and dependency-free: parse with the browser
// DOMParser for validation, then re-indent by walking the tree. Comments and
// processing instructions survive.
import { MAX_WORK, tooLarge, type FormatResult } from "./format";

const PROLOG = /^<\?xml[^>]*\?>/;

export function formatXml(input: string, indentSize = 2): FormatResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Paste XML first." };

  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "application/xml");
  const failure = doc.querySelector("parsererror");
  if (failure) {
    const detail = failure.textContent?.trim() ?? "Invalid XML.";
    return { ok: false, error: cleanParserError(detail) };
  }

  const pad = " ".repeat(indentSize);
  const lines: string[] = [];
  const prolog = PROLOG.exec(text);
  if (prolog) lines.push(prolog[0]);

  for (const node of Array.from(doc.childNodes)) {
    writeNode(node, 0);
  }

  const output = lines.join("\n");
  if (output.length > MAX_WORK) return tooLarge(output.length, "Formatted XML");
  return { ok: true, output };

  function writeNode(node: Node, depth: number): void {
    const prefix = pad.repeat(depth);

    if (node.nodeType === Node.TEXT_NODE) {
      const value = node.nodeValue?.trim();
      if (value) lines.push(prefix + value);
      return;
    }
    if (node.nodeType === Node.COMMENT_NODE) {
      lines.push(`${prefix}<!--${node.nodeValue ?? ""}-->`);
      return;
    }
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
      lines.push(`${prefix}<?${node.nodeName} ${node.nodeValue ?? ""}?>`);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const element = node as Element;
    const attrs = Array.from(element.attributes)
      .map((a) => ` ${a.name}="${a.value}"`)
      .join("");
    const children = Array.from(element.childNodes).filter(
      (child) =>
        child.nodeType === Node.ELEMENT_NODE ||
        child.nodeType === Node.COMMENT_NODE ||
        (child.nodeType === Node.TEXT_NODE && (child.nodeValue?.trim() ?? "") !== ""),
    );

    if (children.length === 0) {
      lines.push(`${prefix}<${element.tagName}${attrs}/>`);
      return;
    }

    // A single text child stays on one line so prose is not shredded.
    if (children.length === 1 && children[0].nodeType === Node.TEXT_NODE) {
      const value = children[0].nodeValue?.trim() ?? "";
      lines.push(`${prefix}<${element.tagName}${attrs}>${value}</${element.tagName}>`);
      return;
    }

    lines.push(`${prefix}<${element.tagName}${attrs}>`);
    for (const child of children) writeNode(child, depth + 1);
    lines.push(`${prefix}</${element.tagName}>`);
  }
}

function cleanParserError(detail: string): string {
  return detail.split("\n")[0]?.replace(/^error on line \d+.*?:\s*/i, "") || "Invalid XML.";
}