// Small helpers shared by the 问 AI boxes (奇门, 我的房子), owner 2027-01-01.
import type { ReactNode } from "react";

/** The model writes **bold**; show it as bold instead of raw asterisks. */
export function ChatText({ text }: { text: string }): ReactNode {
  const parts = text.replace(/^#{1,4}\s*/gm, "").split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>;
}

/** Suggested questions not asked yet (owner: 「在是一个prompt过后，可以再显示问答suggest prompt吗？」): up to `n` of them. */
export function nextSuggestions(pool: string[], asked: string[], n = 3): string[] {
  const done = new Set(asked.map((q) => q.trim()));
  return pool.filter((q) => ![...done].some((a) => a.includes(q) || q.includes(a))).slice(0, n);
}
