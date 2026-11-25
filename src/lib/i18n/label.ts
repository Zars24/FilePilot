import type { Dictionary } from "@/i18n";

/**
 * Translate a UI string by its English source. English dictionaries leave the
 * map empty, so the key itself is the English copy; a missing Indonesian entry
 * falls back to English instead of failing silently at build time.
 */
export function translateLabel(dict: Dictionary, text: string): string {
  return dict.labels[text] ?? text;
}
