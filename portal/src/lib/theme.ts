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
// period. Classic stays the default; the choice is remembered per device. The green look has its own light/dark setting; it
// layers html.theme-green overrides from index.css on top, so components are unchanged.
// Preview: Docs/previews/theme_dark_green_2026-12-20.html.
const STYLE_KEY = "zgc_style";
export type Style = "classic" | "green";

export function getInitialStyle(): Style {
  return localStorage.getItem(STYLE_KEY) === "green" ? "green" : "classic";
}

// 新版 has its own 明亮/暗黑 setting (owner 2026-12-20; 新版 明亮 = new layout with the classic light colours, owner ruling), default 暗黑 as first released, so a classic-light user
// who tries 新版 still sees the dark-green look first.
const GREEN_THEME_KEY = "zgc_green_theme";
export function getInitialGreenTheme(): Theme {
  return localStorage.getItem(GREEN_THEME_KEY) === "light" ? "light" : "dark";
}

export function applyTheme(theme: Theme, style: Style = "classic", greenTheme: Theme = "dark") {
  const root = document.documentElement;
  root.classList.toggle("dark", style === "green" ? greenTheme === "dark" : theme === "dark");
  localStorage.setItem(GREEN_THEME_KEY, greenTheme);
  root.classList.toggle("theme-green", style === "green");
  localStorage.setItem(THEME_KEY, theme);
  localStorage.setItem(STYLE_KEY, style);
}
