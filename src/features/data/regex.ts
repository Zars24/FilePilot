// Regex safety checks. Two layers:
//   1. a static lint for patterns that are known to backtrack catastrophically
//   2. a hard time budget applied by the runner in `regex-worker.ts`
// A warning does not block: it tells the user why a pattern may hang.
export type RegexRisk = { level: "high" | "medium"; message: string };

const NESTED_QUANTIFIER = /(\((?:\?:)?[^()]*[*+]\s*[^()]*\)\s*[*+])/;
const ADJACENT_QUANTIFIERS = /(\*|\+|\{\d+,\})\s*(\*|\+|\{\d+,\})/;
const UNBOUNDED_DOT_STAR = /\.\*(?!\?)/;
const ALTERNATION_IN_LOOP = /\(([^()]*\|[^()]*)\)[*+]/;

export function analyzePattern(pattern: string): RegexRisk[] {
  const risks: RegexRisk[] = [];
  if (NESTED_QUANTIFIER.test(pattern)) {
    risks.push({
      level: "high",
      message:
        "A repeated group contains another repetition (e.g. (a+)+). On a long input this can take exponential time and freeze the tab.",
    });
  }
  if (ALTERNATION_IN_LOOP.test(pattern)) {
    risks.push({
      level: "high",
      message:
        "A repeated group contains alternatives (e.g. (a|a)+). Make the branches distinct or anchor the pattern.",
    });
  }
  if (ADJACENT_QUANTIFIERS.test(pattern)) {
    risks.push({
      level: "high",
      message: "Two quantifiers follow each other (e.g. a**). Check the pattern — this often backtracks badly.",
    });
  }
  if (UNBOUNDED_DOT_STAR.test(pattern)) {
    risks.push({
      level: "medium",
      message: "An unbounded .* can scan the whole input. Prefer .*? or a narrower class when you know the shape.",
    });
  }
  return risks;
}

export type RegexFlags = { g: boolean; i: boolean; m: boolean; s: boolean; u: boolean; y: boolean };

export function buildRegex(pattern: string, flags: RegexFlags): { re: RegExp } | { error: string } {
  const text = `${flags.g ? "g" : ""}${flags.i ? "i" : ""}${flags.m ? "m" : ""}${flags.s ? "s" : ""}${flags.u ? "u" : ""}${flags.y ? "y" : ""}`;
  try {
    return { re: new RegExp(pattern, text) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : `Invalid pattern /${pattern}/${text}.` };
  }
}

export type MatchGroup = { index: number; value: string | undefined };

export type RegexMatch = {
  text: string;
  index: number;
  groups: MatchGroup[];
  named: Record<string, string | undefined>;
};

/** Synchronous match collection. Only call with a pattern the worker deems safe. */
export function collectMatches(
  re: RegExp,
  input: string,
  limit = 1000,
): { matches: RegexMatch[]; truncated: boolean } {
  const matches: RegexMatch[] = [];
  const global = re.global;
  const flags = re.flags.replace("g", "");

  if (!global) {
    const m = new RegExp(re.source, flags).exec(input);
    return { matches: m ? [toMatch(m)] : [], truncated: false };
  }

  // A copy keeps the caller's lastIndex untouched and avoids infinite loops on
  // zero-width matches by advancing one character.
  const scanner = new RegExp(re.source, re.flags);
  let hit: RegExpExecArray | null;
  while ((hit = scanner.exec(input)) !== null) {
    matches.push(toMatch(hit));
    if (matches.length >= limit) return { matches, truncated: true };
    if (hit[0] === "") scanner.lastIndex++;
  }
  return { matches, truncated: false };
}

function toMatch(m: RegExpExecArray): RegexMatch {
  const groups = m.map((value, index) => ({ index, value }));
  return {
    text: m[0],
    index: m.index,
    groups: groups.slice(1),
    named: m.groups ? { ...m.groups } : {},
  };
}

/** Render the input with match ranges wrapped for display. */
export function highlightRanges(
  input: string,
  matches: readonly RegexMatch[],
): { text: string; hit: boolean }[] {
  const parts: { text: string; hit: boolean }[] = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.text === "") continue; // zero-width hits would split every character
    if (m.index > cursor) parts.push({ text: input.slice(cursor, m.index), hit: false });
    parts.push({ text: m.text, hit: true });
    cursor = m.index + m.text.length;
  }
  if (cursor < input.length) parts.push({ text: input.slice(cursor), hit: false });
  return parts;
}