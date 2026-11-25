"use client";

import { cx } from "@/components/ui/primitives";
import { usePreferences } from "@/components/providers/preferences";
import { localeNames, localeShortNames, locales } from "@/i18n";

// Two-segment control instead of a native select: the current language is always
// visible, and both options are one tap away on touch screens. Each segment gets
// a full 44px target on phones and the 32px header rhythm from `sm` up.
export function LanguageSwitcher() {
  const { locale, setLocale, dict } = usePreferences();

  return (
    <div
      role="group"
      aria-label={dict.language.label}
      className="inline-flex items-center rounded-xs border border-rule bg-surface p-0.5"
    >
      {locales.map((value) => {
        const active = locale === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            aria-label={localeNames[value]}
            title={localeNames[value]}
            onClick={() => setLocale(value)}
            className={cx(
              "inline-flex h-10 min-w-8 items-center justify-center rounded-xs px-1.5 font-mono text-meta uppercase tracking-[0.06em] transition-colors duration-[var(--duration-fast)] sm:h-7",
              active
                ? "bg-ink text-canvas"
                : "text-muted hover:bg-rule/40 hover:text-ink",
            )}
          >
            {localeShortNames[value]}
          </button>
        );
      })}
    </div>
  );
}
