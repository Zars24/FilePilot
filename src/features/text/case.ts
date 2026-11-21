// Case conversions. Word splitting accepts camelCase, snake_case, kebab-case and
// spaced prose so all modes work on the same input.
export type CaseMode =
  | "upper"
  | "lower"
  | "title"
  | "sentence"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant"
  | "alternating"
  | "inverse";

// Title case keeps short connecting words lowercase unless they open or close.
const MINOR = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "in", "nor", "of", "on",
  "or", "per", "the", "to", "up", "via", "vs", "with",
]);

export function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function convertCase(input: string, mode: CaseMode): string {
  switch (mode) {
    case "upper":
      return input.toUpperCase();
    case "lower":
      return input.toLowerCase();
    case "title":
      return titleCase(input);
    case "sentence":
      return sentenceCase(input);
    case "camel":
      return joinWords(input, (word, i) => (i === 0 ? word.toLowerCase() : capitalize(word.toLowerCase())));
    case "pascal":
      return joinWords(input, (word) => capitalize(word.toLowerCase()));
    case "snake":
      return joinWords(input, (word) => word.toLowerCase(), "_");
    case "kebab":
      return joinWords(input, (word) => word.toLowerCase(), "-");
    case "constant":
      return joinWords(input, (word) => word.toUpperCase(), "_");
    case "alternating":
      return alternate(input);
    case "inverse":
      return Array.from(input)
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join("");
  }
}

function joinWords(input: string, map: (word: string, index: number) => string, sep = ""): string {
  return splitWords(input).map(map).join(sep);
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function titleCase(input: string): string {
  const words = input.split(/(\s+)/);
  const positions = words.flatMap((word, index) => (word.trim() ? [index] : []));
  const first = positions[0];
  const last = positions[positions.length - 1];
  return words
    .map((word, index) => {
      if (!word.trim()) return word;
      const lower = word.toLowerCase();
      const isEdge = index === first || index === last;
      if (!isEdge && MINOR.has(lower.replace(/[^\p{L}]/gu, ""))) return lower;
      return capitalize(lower);
    })
    .join("");
}

function sentenceCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
}

function alternate(input: string): string {
  let letterIndex = 0;
  return Array.from(input)
    .map((ch) => {
      if (!/\p{L}/u.test(ch)) return ch;
      const out = letterIndex % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
      letterIndex++;
      return out;
    })
    .join("");
}