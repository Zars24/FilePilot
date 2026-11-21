// HTML formatter built on the browser's own parser, so malformed markup is
// normalised rather than silently mangled. <pre>, <textarea>, <script> and
// <style> content is kept byte-for-byte.
import { describeError, MAX_WORK, tooLarge, type FormatResult } from "./format";

const RAW_TEXT = new Set(["PRE", "TEXTAREA", "SCRIPT", "STYLE"]);
const VOID = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "param", "source", "track", "wbr",
]);
const INLINE = new Set([
  "a", "abbr", "b", "bdi", "bdo", "br", "cite", "code", "data", "dfn", "em",
  "i", "kbd", "mark", "q", "s", "samp", "small", "span", "strong", "sub",
  "sup", "time", "u", "var", "wbr", "img",
]);

export function formatHtml(input: string, indent = 2): FormatResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Paste HTML first." };

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text, "text/html");
  } catch (err) {
    return { ok: false, error: describeError(err, "Could not parse the HTML.") };
  }
  if (!doc.documentElement) return { ok: false, error: "Could not parse the HTML." };

  const pad = " ".repeat(indent);
  const lines: string[] = [];
  if (text.startsWith("<!doctype") || text.startsWith("<!DOCTYPE")) lines.push("<!doctype html>");

  const walk = (node: Node, depth: number) => {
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
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${escapeAttr(a.value)}"`)
      .join("");

    if (VOID.has(tag)) {
      lines.push(`${prefix}<${tag}${attrs}>`);
      return;
    }
    if (RAW_TEXT.has(el.tagName)) {
      const raw = el.textContent ?? "";
      lines.push(`${prefix}<${tag}${attrs}>`);
      lines.push(...raw.replace(/^\n+|\n+$/g, "").split("\n").map((line) => pad.repeat(depth + 1) + line));
      lines.push(`${prefix}</${tag}>`);
      return;
    }

    const children = Array.from(el.childNodes).filter(
      (child) =>
        child.nodeType === Node.ELEMENT_NODE ||
        child.nodeType === Node.COMMENT_NODE ||
        (child.nodeType === Node.TEXT_NODE && (child.nodeValue?.trim() ?? "") !== ""),
    );

    if (children.length === 0) {
      lines.push(`${prefix}<${tag}${attrs}></${tag}>`);
      return;
    }

    // Keep inline-only runs on one line: splitting "text <b>bold</b> more" hurts
    // readability and can change how whitespace renders.
    const allInline =
      children.every((child) => child.nodeType === Node.TEXT_NODE || INLINE.has((child as Element).tagName?.toLowerCase()));
    if (allInline) {
      lines.push(`${prefix}<${tag}${attrs}>${inlineHtml(el)}</${tag}>`);
      return;
    }

    lines.push(`${prefix}<${tag}${attrs}>`);
    for (const child of children) walk(child, depth + 1);
    lines.push(`${prefix}</${tag}>`);
  };

  for (const child of Array.from(doc.documentElement.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE || child.nodeType === Node.COMMENT_NODE) walk(child, 0);
  }

  const output = lines.join("\n");
  if (output.length > MAX_WORK) return tooLarge(output.length, "Formatted HTML");
  return { ok: true, output };
}

function inlineHtml(el: Element): string {
  return Array.from(el.childNodes)
    .map((child) => {
      if (child.nodeType === Node.TEXT_NODE) return collapse(child.nodeValue ?? "");
      if (child.nodeType === Node.COMMENT_NODE) return `<!--${child.nodeValue ?? ""}-->`;
      if (child.nodeType !== Node.ELEMENT_NODE) return "";
      const inner = child as Element;
      const tag = inner.tagName.toLowerCase();
      const attrs = Array.from(inner.attributes)
        .map((a) => ` ${a.name}="${escapeAttr(a.value)}"`)
        .join("");
      if (VOID.has(tag)) return `<${tag}${attrs}>`;
      return `<${tag}${attrs}>${inlineHtml(inner)}</${tag}>`;
    })
    .join("");
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}