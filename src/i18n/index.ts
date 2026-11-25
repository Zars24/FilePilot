import { en, type Dictionary } from "./en";
import { id } from "./id";

export { en, id };
export type { Dictionary };

export const dictionaries = { en, id } as const;
export type Locale = keyof typeof dictionaries;

export const locales = ["en", "id"] as const satisfies readonly Locale[];
export const defaultLocale: Locale = "en";

export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale] ?? en;
}

export const localeNames: Record<Locale, string> = {
  en: "English",
  id: "Bahasa Indonesia",
};

/** Compact labels for the header switcher. */
export const localeShortNames: Record<Locale, string> = {
  en: "EN",
  id: "ID",
};
