/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Light theme is the base (unprefixed) value; dark theme is applied via the `dark:`
        // variant, toggled by a `.dark` class on <html> (see src/lib/theme.ts). paper/ink here
        // keep their original light-theme roles (paper = light page bg, ink = dark text) —
        // components pair them with an explicit dark: swap (e.g. `bg-paper dark:bg-ink`)
        // rather than the tokens themselves changing meaning between themes.
        paper: "#e9e4dc",
        ink: "#15110d",
        // `panel` is the dark theme's raised card surface (light theme cards use plain white).
        panel: "#221c15",
        seal: "#a6392c",
        jade: "#4b6b57",
        // Brighter jade for dark backgrounds — the base #4b6b57 falls below readable contrast
        // on the near-black dark-theme page (~3.6:1, under WCAG's 4.5:1 for normal text) —
        // same hue, just lightened. Used as `text-jade dark:text-jadeDark`.
        jadeDark: "#6fa189",
        gold: "#ad8a46",
      },
    },
  },
  plugins: [],
};
