import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";

// __APP_VERSION__ / __BUILD_TIME__ — a small faded version indicator next to the app title, so
// the owner can visually confirm which deploy is actually live (owner request 2026-07-17,
// followed up asking for a real "v1.0.10"-style number rather than a timestamp). version.json's
// patch number auto-increments on every PRODUCTION build (not `vite dev`, checked via the
// `command` argument below, so running the dev server repeatedly during verification doesn't
// inflate it) — this is the actual source of truth for "which deploy is live," not something
// that needs to be remembered/bumped by hand.
const versionFilePath = fileURLToPath(new URL("./version.json", import.meta.url));

function nextVersion(command: string): string {
  const current = JSON.parse(readFileSync(versionFilePath, "utf-8")) as { version: string };
  if (command !== "build") return current.version;
  const [major, minor, patch] = current.version.split(".").map(Number);
  const bumped = `${major}.${minor}.${patch + 1}`;
  writeFileSync(versionFilePath, JSON.stringify({ version: bumped }) + "\n");
  return bumped;
}

export default defineConfig(({ command }) => ({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(nextVersion(command)),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  // Three pages: the app, the printable 八字报告 (owner 2026-12-29) and the 风水报告 (owner 2027-01-02).
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        report: fileURLToPath(new URL("./report.html", import.meta.url)),
        houseReport: fileURLToPath(new URL("./house-report.html", import.meta.url)),
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8787", // wrangler dev, once the worker exists
    },
  },
}));
