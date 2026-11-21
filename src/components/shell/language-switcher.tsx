"use client";

import { useId } from "react";
import { usePreferences } from "@/components/providers/preferences";
import { localeNames, locales } from "@/i18n";

// A native <select> keeps keyboard and screen-reader behavior correct with no
// custom widget code. The label is visually hidden but present.
export function LanguageSwitcher() {
  const { locale, setLocale, dict } = usePreferences();
  const id = useId();

  return (
    <div className="inline-flex items-center gap-1.5">
      <label htmlFor={id} className="sr-only">
        {dict.language.label}
      </label>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="hidden size-4 text-muted sm:block" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" />
      </svg>
      <select
        id={id}
        value={locale}
        onChange={(event) => setLocale(event.target.value as typeof locale)}
        className="h-8 rounded-[2px] border border-rule bg-surface py-1 pl-1.5 pr-1 text-xs text-ink transition-colors duration-[120ms] hover:border-ink/40 focus:border-accent-text"
      >
        {locales.map((value) => (
          <option key={value} value={value}>
            {localeNames[value]}
          </option>
        ))}
      </select>
    </div>
  );
}
