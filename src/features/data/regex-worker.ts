// Worker-side regex runner. The pattern executes here, never on the main thread,
// so a pathological pattern can be abandoned after a deadline without freezing
// the page. The host terminates the worker when the budget expires.
import { buildRegex, collectMatches, type RegexFlags, type RegexMatch } from "./regex";

export type RegexRequest = { pattern: string; flags: RegexFlags; input: string; limit: number };

export type RegexResponse =
  | { ok: true; matches: RegexMatch[]; truncated: boolean }
  | { ok: false; error: string };

export function runRegex(request: RegexRequest): RegexResponse {
  const built = buildRegex(request.pattern, request.flags);
  if ("error" in built) return { ok: false, error: built.error };
  try {
    const { matches, truncated } = collectMatches(built.re, request.input, request.limit);
    return { ok: true, matches, truncated };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "The pattern failed to run." };
  }
}

/** Budget in milliseconds before the host kills the worker. */
export const REGEX_BUDGET_MS = 1500;
export const REGEX_MATCH_LIMIT = 1000;