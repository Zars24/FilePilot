// JSON formatting and validation. Uses the native parser (no dependency) and
// re-serialises with the requested indentation so key order is preserved.
import { describeError, MAX_WORK, tooLarge } from "./format";
import { jsonErrorOffset, offsetToLineColumn } from "./json-locate";

export type JsonIndent = 2 | 4 | "tab" | "minify";

export type JsonResult =
  | { ok: true; output: string; keys: number; depth: number }
  | { ok: false; error: string; line?: number; column?: number };

export function formatJson(input: string, indent: JsonIndent, sortKeys = false): JsonResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Paste JSON first." };

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error && err.message ? err.message : "Invalid JSON.";
    const offset = jsonErrorOffset(text);
    if (offset !== null) {
      const { line, column } = offsetToLineColumn(text, offset);
      return { ok: false, error: message, line, column };
    }
    return { ok: false, error: message };
  }

  const sorted = sortKeys ? sortDeep(value) : value;
  const spacing = indent === "tab" ? "\t" : indent === "minify" ? 0 : indent;
  const output = JSON.stringify(sorted, null, spacing);
  if (output.length > MAX_WORK) return tooLarge(output.length, "Formatted JSON");

  const { keys, depth } = inspect(sorted);
  return { ok: true, output, keys, depth };
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, sortDeep(child)]),
    );
  }
  return value;
}

function inspect(value: unknown): { keys: number; depth: number } {
  let keys = 0;
  let depth = 0;
  const walk = (node: unknown, level: number) => {
    if (Array.isArray(node)) {
      node.forEach((child) => walk(child, level + 1));
    } else if (node && typeof node === "object") {
      depth = Math.max(depth, level + 1);
      for (const child of Object.values(node)) {
        keys++;
        walk(child, level + 1);
      }
    }
  };
  walk(value, 0);
  return { keys, depth };
}

/** Build CSV rows from a JSON array of objects or a single object. */
export function jsonToRows(input: string): { rows: string[][]; error?: string } {
  let value: unknown;
  try {
    value = JSON.parse(input);
  } catch (err) {
    return { rows: [], error: describeError(err, "Invalid JSON.") };
  }

  const list = Array.isArray(value) ? value : [value];
  if (list.length === 0) return { rows: [], error: "The array is empty, so there is nothing to convert." };

  const flat = list.map((entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? flatten(entry as Record<string, unknown>)
      : ({ value: entry } as Record<string, unknown>),
  );

  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of flat) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }

  const rows = [
    headers,
    ...flat.map((row) =>
      headers.map((key) => {
        const cell = row[key];
        if (cell === undefined || cell === null) return "";
        if (typeof cell === "object") return JSON.stringify(cell);
        return String(cell);
      }),
    ),
  ];
  return { rows };
}

// Nested objects become dotted columns; arrays stay a JSON string so no data is lost.
function flatten(entry: Record<string, unknown>, prefix = ""): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(entry)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(out, flatten(value as Record<string, unknown>, name));
    } else {
      out[name] = value;
    }
  }
  return out;
}