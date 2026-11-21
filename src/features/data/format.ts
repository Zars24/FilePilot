// Shared formatter output shape: either formatted text or a human message.
export type FormatResult =
  | { ok: true; output: string }
  | { ok: false; error: string; line?: number; column?: number };

export function describeError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * Character budget guard for tools that expand input (regex replace, JSON
 * pretty-print). Stops a small paste from pinning the tab.
 */
export const MAX_WORK = 5_000_000;

export function tooLarge(work: number, what: string): { ok: false; error: string } {
  return {
    ok: false,
    error: `${what} would produce ${work.toLocaleString("en-US")} characters. Trim the input to under ${MAX_WORK.toLocaleString("en-US")}.`,
  };
}