// Line-level text operations: duplicates, sorting, find & replace, cleaning.
// Every function keeps line endings as \n in the output; callers decide on files.

export type LineOptions = { ignoreCase: boolean; trim: boolean };

export function removeDuplicateLines(
  input: string,
  opts: LineOptions & { keepLast?: boolean },
): { output: string; removed: number } {
  const lines = splitLines(input);
  const keyOf = (line: string) => {
    const key = opts.trim ? line.trim() : line;
    return opts.ignoreCase ? key.toLowerCase() : key;
  };

  if (opts.keepLast) {
    const lastIndex = new Map<string, number>();
    lines.forEach((line, i) => lastIndex.set(keyOf(line), i));
    const kept = lines.filter((line, i) => lastIndex.get(keyOf(line)) === i);
    return { output: kept.join("\n"), removed: lines.length - kept.length };
  }

  const seen = new Set<string>();
  const kept: string[] = [];
  let removed = 0;
  for (const line of lines) {
    const key = keyOf(line);
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    kept.push(line);
  }
  return { output: kept.join("\n"), removed };
}

export type SortMode = "asc" | "desc" | "natural" | "length" | "reverse" | "shuffle";

export function sortLines(
  input: string,
  opts: { mode: SortMode; ignoreCase: boolean; unique: boolean },
): string {
  let lines = splitLines(input);
  const compare = (a: string, b: string) => {
    const left = opts.ignoreCase ? a.toLowerCase() : a;
    const right = opts.ignoreCase ? b.toLowerCase() : b;
    if (opts.mode === "length") return left.length - right.length || left.localeCompare(right);
    if (opts.mode === "natural") return left.localeCompare(right, undefined, { numeric: true });
    return left.localeCompare(right);
  };

  switch (opts.mode) {
    case "reverse":
      lines = lines.reverse();
      break;
    case "shuffle":
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      break;
    case "desc":
      lines = lines.sort((a, b) => compare(b, a));
      break;
    default:
      lines = lines.sort(compare);
  }

  if (opts.unique) {
    const seen = new Set<string>();
    lines = lines.filter((line) => {
      const key = opts.ignoreCase ? line.toLowerCase() : line;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return lines.join("\n");
}

export type ReplaceOptions = {
  regex: boolean;
  caseSensitive: boolean;
  wholeWord: boolean;
};

export function findReplace(
  input: string,
  find: string,
  replacement: string,
  opts: ReplaceOptions,
): { output: string; count: number; error?: string } {
  if (find === "") return { output: input, count: 0, error: "Enter something to find." };

  let source = opts.regex ? find : escapeRegExp(find);
  if (opts.wholeWord) source = `\\b(?:${source})\\b`;

  let pattern: RegExp;
  try {
    pattern = new RegExp(source, `g${opts.caseSensitive ? "" : "i"}`);
  } catch (err) {
    return {
      output: input,
      count: 0,
      error: err instanceof Error ? `Invalid regular expression: ${err.message}` : "Invalid pattern.",
    };
  }

  let count = 0;
  // A function replacer never expands `$` patterns, so a plain-text replacement
  // stays literal. In regex mode we call `String.replace` semantics ourselves by
  // passing the replacement through `substitute`.
  const output = input.replace(pattern, (...args) => {
    count++;
    if (!opts.regex) return replacement;
    return substitute(replacement, args as [string, ...(string | undefined)[]]);
  });
  return { output, count };
}

// Mirrors the `$1`, `$&`, `$`` and `$'` tokens of String.prototype.replace.
function substitute(template: string, args: [string, ...(string | undefined)[]]): string {
  const whole = args[0];
  const groups = args.slice(1, -2);
  const offset = Number(args[args.length - 2]);
  const full = String(args[args.length - 1]);
  return template.replace(/\$(\$|&|`|'|\d{1,2})/g, (_m, token: string) => {
    if (token === "$") return "$";
    if (token === "&") return whole;
    if (token === "`") return full.slice(0, offset);
    if (token === "'") return full.slice(offset + whole.length);
    const index = Number(token);
    return index === 0 ? whole : (groups[index - 1] ?? "");
  });
}

export type CleanOptions = {
  trimLines: boolean;
  collapseSpaces: boolean;
  removeBlankLines: boolean;
  stripHtml: boolean;
  removeZeroWidth: boolean;
  normalizeQuotes: boolean;
};

export function cleanText(input: string, opts: CleanOptions): string {
  let text = input.replace(/\r\n?/g, "\n");
  if (opts.stripHtml) text = text.replace(/<[^>]*>/g, "");
  if (opts.removeZeroWidth) text = text.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "");
  if (opts.normalizeQuotes) {
    text = text.replace(/[\u2018\u2019\u201A\u201B]/g, "'").replace(/[\u201C\u201D\u201E\u201F]/g, '"');
  }
  if (opts.collapseSpaces) text = text.replace(/[^\S\n]+/g, " ");
  let lines = splitLines(text);
  if (opts.trimLines) lines = lines.map((line) => line.trim());
  if (opts.removeBlankLines) lines = lines.filter((line) => line.trim() !== "");
  return lines.join("\n");
}

export function splitLines(input: string): string[] {
  if (input === "") return [];
  return input.replace(/\r\n?/g, "\n").split("\n");
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}