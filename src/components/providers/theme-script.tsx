import Script from "next/script";

// Inline, render-blocking script: applies the saved (or system) theme before the
// first paint so there is no flash of the wrong theme (blueprint §5.5).
const script = `
(function () {
  try {
    var stored = localStorage.getItem("filepilot.theme");
    var dark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
    var locale = localStorage.getItem("filepilot.locale");
    if (locale === "id" || locale === "en") document.documentElement.lang = locale;
  } catch (e) {}
})();
`;

export function ThemeScript() {
  return (
    <Script
      id="theme-init"
      strategy="beforeInteractive"
      // Static, self-authored string — no user input is interpolated.
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}
