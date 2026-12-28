// Chinese / English (owner 2026-12-28: needed for the public launch; 「the english must make sense, not
// direct translate」). Each screen string is written twice, side by side: tr("中文", "English"). The
// English is written for meaning, as a native speaker would say it, not word for word; 八字/風水 terms
// get a plain gloss (see lib/glossary.ts) instead of a bare pinyin word.
// The choice is per device (localStorage zgc_lang) and switching reloads the page, so tr() is a plain
// function: no hooks needed. Requests carry X-Lang so the worker can answer in the same language.
export type Lang = "zh" | "en";

function readLang(): Lang {
  try {
    return localStorage.getItem("zgc_lang") === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

export const LANG: Lang = readLang();
export const isEn = LANG === "en";

if (typeof document !== "undefined") document.documentElement.lang = isEn ? "en" : "zh";

/** Pick the string for the current language. Chinese still goes through simplify() as before. */
export function tr(zh: string, en: string): string {
  return isEn ? en : zh;
}

/** Same as tr() for any value, e.g. a whole lookup table: pick({…中文}, {…English}). */
export function pick<T>(zh: T, en: T): T {
  return isEn ? en : zh;
}

export function setLang(l: Lang) {
  try {
    localStorage.setItem("zgc_lang", l);
  } catch {
    /* private mode: stay in the current language */
  }
  window.location.reload();
}
