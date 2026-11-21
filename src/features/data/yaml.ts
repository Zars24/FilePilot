// YAML -> JSON. The parser is the `yaml` package (correct anchors, multi-doc,
// block scalars). Output is JSON so it can be pasted straight into any tool.
import { parseAllDocuments } from "yaml";
import { describeError, MAX_WORK, tooLarge } from "./format";
import type { JsonResult } from "./json";

export function yamlToJson(input: string, indent: 2 | 4 = 2): JsonResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Paste YAML first." };

  let docs: unknown[];
  try {
    const parsed = parseAllDocuments(text);
    const failed = parsed.find((doc) => doc.errors.length > 0);
    if (failed) {
      const first = failed.errors[0];
      return { ok: false, error: first.message, line: first.linePos?.[0]?.line, column: first.linePos?.[0]?.col };
    }
    docs = parsed.map((doc) => doc.toJS());
  } catch (err) {
    return { ok: false, error: describeError(err, "Invalid YAML.") };
  }

  const value = docs.length === 1 ? docs[0] : docs;
  const output = JSON.stringify(value, null, indent);
  if (output.length > MAX_WORK) return tooLarge(output.length, "JSON output");
  return { ok: true, output, keys: 0, depth: 0 };
}