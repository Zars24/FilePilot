// SQL pretty-printer. Tokeniser-based: strings, quoted identifiers and comments
// are preserved verbatim; everything else is laid out with clause keywords on
// their own line and one indent level for the select list.
import { MAX_WORK, tooLarge, type FormatResult } from "./format";

const CLAUSES = new Set([
  "SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET",
  "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM", "JOIN", "LEFT JOIN",
  "RIGHT JOIN", "INNER JOIN", "OUTER JOIN", "FULL JOIN", "CROSS JOIN", "LEFT OUTER JOIN",
  "RIGHT OUTER JOIN", "ON", "UNION", "UNION ALL", "INTERSECT", "EXCEPT", "WITH",
  "RETURNING", "USING", "WINDOW", "PARTITION BY",
]);

type Token = { type: "word" | "string" | "comment" | "punct" | "space"; value: string };

export function formatSql(input: string, indent = 2): FormatResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Paste SQL first." };

  const tokens = tokenize(text);
  const pad = " ".repeat(indent);
  const lines: string[] = [];
  let current = "";
  let depth = 0;

  const flush = () => {
    if (current.trim()) lines.push(pad.repeat(depth) + current.trim());
    current = "";
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type === "space") {
      if (current && !current.endsWith(" ")) current += " ";
      continue;
    }
    if (token.type === "comment") {
      if (current.trim()) flush();
      lines.push(pad.repeat(depth) + token.value);
      continue;
    }

    if (token.type === "word") {
      const phrase = readPhrase(tokens, i);
      if (phrase) {
        flush();
        lines.push(pad.repeat(depth) + phrase.text);
        depth = clauseIndent(phrase.text);
        i = phrase.end;
        continue;
      }
      const upper = token.value.toUpperCase();
      if (upper === "AND" || upper === "OR") {
        flush();
        lines.push(pad.repeat(depth + 1) + upper);
        current = "";
        continue;
      }
      current += token.value;
      continue;
    }

    if (token.value === "(") {
      current += "(";
      depth++;
      continue;
    }
    if (token.value === ")") {
      depth = Math.max(0, depth - 1);
      current = current.trimEnd() + ")";
      continue;
    }
    if (token.value === ",") {
      current = current.trimEnd() + ",";
      flush();
      continue;
    }
    current += token.value;
  }
  flush();

  const output = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  if (output.length > MAX_WORK) return tooLarge(output.length, "Formatted SQL");
  return { ok: true, output };
}

function clauseIndent(text: string): number {
  return text.startsWith("(") ? 1 : 0;
}

// Multi-word clauses ("GROUP BY") count as one line.
function readPhrase(tokens: Token[], start: number): { text: string; end: number } | null {
  const words: string[] = [];
  const indices: number[] = [];
  for (let i = start; i < tokens.length && words.length < 3; i++) {
    if (tokens[i].type === "space") continue;
    if (tokens[i].type !== "word") break;
    words.push(tokens[i].value.toUpperCase());
    indices.push(i);
    const candidate = words.join(" ");
    if (CLAUSES.has(candidate)) {
      // Prefer the longest match, so "LEFT OUTER JOIN" wins over "LEFT JOIN".
      const longer = words.length < 3 ? peekLonger(tokens, i, candidate) : null;
      if (longer) return longer;
      return { text: candidate, end: i };
    }
  }
  return null;
}

function peekLonger(tokens: Token[], end: number, current: string): { text: string; end: number } | null {
  const words = [current];
  for (let i = end + 1; i < tokens.length && words.length < 3; i++) {
    if (tokens[i].type === "space") continue;
    if (tokens[i].type !== "word") break;
    words.push(tokens[i].value.toUpperCase());
    const candidate = words.join(" ");
    if (CLAUSES.has(candidate) && words.length > 1) return { text: candidate, end: i };
  }
  return null;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      let j = i;
      while (j < input.length && /\s/.test(input[j])) j++;
      tokens.push({ type: "space", value: input.slice(i, j) });
      i = j;
      continue;
    }

    // Line comment (-- or #) and block comment.
    if ((ch === "-" && input[i + 1] === "-") || ch === "#") {
      let j = i;
      while (j < input.length && input[j] !== "\n") j++;
      tokens.push({ type: "comment", value: input.slice(i, j).trimEnd() });
      i = j;
      continue;
    }
    if (ch === "/" && input[i + 1] === "*") {
      const end = input.indexOf("*/", i + 2);
      const j = end === -1 ? input.length : end + 2;
      tokens.push({ type: "comment", value: input.slice(i, j) });
      i = j;
      continue;
    }

    // Single-quoted string (with '' escapes) and double-quoted / backtick identifiers.
    if (ch === "'" || ch === '"' || ch === "`") {
      let j = i + 1;
      while (j < input.length) {
        if (input[j] === ch) {
          if (input[j + 1] === ch) {
            j += 2;
            continue;
          }
          j++;
          break;
        }
        if (input[j] === "\\") {
          j += 2;
          continue;
        }
        j++;
      }
      tokens.push({ type: "string", value: input.slice(i, j) });
      i = j;
      continue;
    }

    const word = /^[A-Za-z_][\w$]*/.exec(input.slice(i));
    if (word) {
      tokens.push({ type: "word", value: word[0] });
      i += word[0].length;
      continue;
    }

    tokens.push({ type: "punct", value: ch });
    i++;
  }
  return tokens;
}