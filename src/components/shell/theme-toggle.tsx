"use client";

import { usePreferences } from "@/components/providers/preferences";

// Sun/moon toggle with an accessible name that states the next action. Status is
// conveyed by an icon, not color alone (blueprint §5.2).
export function ThemeToggle() {
  const { theme, toggleTheme, dict } = usePreferences();
  const isDark = theme === "dark";
  const label = `${dict.theme.toggle}: ${isDark ? dict.theme.light : dict.theme.dark}`;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="inline-flex size-11 items-center justify-center rounded-xs border border-rule bg-surface text-ink transition-colors duration-[var(--duration-fast)] hover:border-ink/40 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text sm:size-8"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
        {isDark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
          </>
        ) : (
          <path d="M20 13.5A8 8 0 1 1 10.5 4a6.2 6.2 0 0 0 9.5 9.5Z" />
        )}
      </svg>
    </button>
  );
}
