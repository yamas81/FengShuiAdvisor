const THEME_KEY = "zgc_theme";
export type Theme = "light" | "dark";

export function getStoredTheme(): Theme | null {
  const raw = localStorage.getItem(THEME_KEY);
  return raw === "light" || raw === "dark" ? raw : null;
}

export function getInitialTheme(): Theme {
  return getStoredTheme() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

// 新版 look (owner 2026-12-20): a dark-green "glass card" style, offered beside the classic theme for a transition
// period. Classic stays the default; the choice is remembered per device. The green look is dark-only: it turns on
// Tailwind's `.dark` variants and layers html.theme-green overrides from index.css on top, so components are unchanged.
// Preview: Docs/previews/theme_dark_green_2026-12-20.html.
const STYLE_KEY = "zgc_style";
export type Style = "classic" | "green";

export function getInitialStyle(): Style {
  return localStorage.getItem(STYLE_KEY) === "green" ? "green" : "classic";
}

export function applyTheme(theme: Theme, style: Style = "classic") {
  const root = document.documentElement;
  root.classList.toggle("dark", style === "green" || theme === "dark");
  root.classList.toggle("theme-green", style === "green");
  localStorage.setItem(THEME_KEY, theme);
  localStorage.setItem(STYLE_KEY, style);
}
