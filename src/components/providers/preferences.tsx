"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { defaultLocale, getDictionary, type Dictionary, type Locale, locales } from "@/i18n";

type Theme = "light" | "dark";

// Theme and locale live in the DOM (dataset.theme / lang) and localStorage, which
// the inline ThemeScript sets before first paint. useSyncExternalStore keeps React
// in sync with those external sources instead of mirroring them in an effect.
const THEME_EVENT = "filepilot:theme";
const LOCALE_EVENT = "filepilot:locale";

function subscribeTo(event: string) {
  return (onChange: () => void) => {
    window.addEventListener(event, onChange);
    return () => window.removeEventListener(event, onChange);
  };
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function readLocale(): Locale {
  const stored = localStorage.getItem("filepilot.locale");
  return locales.includes(stored as Locale) ? (stored as Locale) : defaultLocale;
}

function announce(event: string) {
  window.dispatchEvent(new Event(event));
}

type Preferences = {
  theme: Theme;
  locale: Locale;
  dict: Dictionary;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setLocale: (locale: Locale) => void;
};

const PreferencesContext = createContext<Preferences | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTo(THEME_EVENT),
    readTheme,
    () => "light" as Theme,
  );
  const locale = useSyncExternalStore(
    subscribeTo(LOCALE_EVENT),
    readLocale,
    () => defaultLocale,
  );

  const setTheme = useCallback((next: Theme) => {
    document.documentElement.dataset.theme = next;
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("filepilot.theme", next);
    announce(THEME_EVENT);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    document.documentElement.lang = next;
    localStorage.setItem("filepilot.locale", next);
    announce(LOCALE_EVENT);
  }, []);

  const value = useMemo<Preferences>(
    () => ({
      theme,
      locale,
      dict: getDictionary(locale),
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      setLocale,
    }),
    [theme, locale, setTheme, setLocale],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): Preferences {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used inside <PreferencesProvider>");
  return value;
}

/** Read the dictionary for the active locale. */
export function useDict(): Dictionary {
  return usePreferences().dict;
}
