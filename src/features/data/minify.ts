// Conservative minifiers. None of these rename variables or drop semicolons:
// the goal is to strip comments and redundant whitespace without changing what
// the code does. Bogus "minification" that breaks scripts is worse than none.
import { MAX_WORK, tooLarge, type FormatResult } from "./format";

const JS_TOKENS =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|\/(?![*/])(?:[^/\\\n[]|\\.|\[(?:[^\]\\]|\\.)*\])+\/[gimsuy]*)/g;

export function minifyJs(input: string): FormatResult {
  if (!input.trim()) return { ok: false, error: "Paste JavaScript first." };

  let output = "";
  let last = 0;
  for (const match of input.matchAll(JS_TOKENS)) {
    const index = match.index ?? 0;
    output += collapse(input.slice(last, index));
    const token = match[0];
    output += token.startsWith("//") || token.startsWith("/*") ? "" : token;
    last = index + token.length;
  }
  output += collapse(input.slice(last));

  output = output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("\n");

  if (output.length > MAX_WORK) return tooLarge(output.length, "Minified JavaScript");
  return { ok: true, output };
}

// Collapse runs of spaces/tabs but keep newlines: ASI depends on them.
function collapse(text: string): string {
  return text.replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n");
}

export function minifyCss(input: string): FormatResult {
  if (!input.trim()) return { ok: false, error: "Paste CSS first." };
  let output = input
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>~+])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
  output = output.replace(/@media\s+/g, "@media ");
  if (output.length > MAX_WORK) return tooLarge(output.length, "Minified CSS");
  return { ok: true, output };
}

export function minifyHtml(input: string): FormatResult {
  if (!input.trim()) return { ok: false, error: "Paste HTML first." };

  // Split into preserved and collapsible chunks so script/style/pre text is untouched.
  const chunk = /<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
  let output = "";
  let last = 0;
  for (const match of input.matchAll(chunk)) {
    const index = match.index ?? 0;
    output += compressHtml(input.slice(last, index));
    output += match[0];
    last = index + match[0].length;
  }
  output += compressHtml(input.slice(last));

  if (output.length > MAX_WORK) return tooLarge(output.length, "Minified HTML");
  return { ok: true, output: output.trim() };
}

function compressHtml(html: string): string {
  return html
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/\s+>/g, ">");
}

export function minifyByLanguage(input: string, language: MinifyLanguage): FormatResult {
  if (language === "js") return minifyJs(input);
  if (language === "css") return minifyCss(input);
  return minifyHtml(input);
}

export type MinifyLanguage = "html" | "css" | "js";

export function detectLanguage(input: string): MinifyLanguage {
  const text = input.trim();
  if (/^\s*</.test(text)) {
    if (/<style[\s>]/i.test(text) && !/<body[\s>]|<div[\s>]|<p[\s>]/i.test(text)) return "css";
    return "html";
  }
  if (/^[^{]*\{[^}]*:[^}]*\}/s.test(text) && !/function|=>|const |let |var /.test(text)) return "css";
  return "js";
}