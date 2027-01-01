// Display-only Traditional-to-Simplified Chinese conversion. This never touches source data —
// the worker's data files and the course material they're extracted from stay exactly as
// transcribed (Traditional, faithful to source). This module only rewrites what actually
// reaches the screen: React children text and a small set of text-bearing DOM attributes
// (placeholder/title/aria-label/alt). Uses opencc-js's phrase-aware dictionary (not a naive
// per-character map), which matters here — some Traditional characters are context-sensitive
// (e.g. 乾卦 the trigram name must stay 乾卦, not become 干卦).
import { Converter } from "opencc-js/t2cn";
import { isValidElement, cloneElement, type ReactNode } from "react";

const convert = Converter({ from: "tw", to: "cn" });

const cache = new Map<string, string>();

export function zh(text: string): string {
  const cached = cache.get(text);
  if (cached !== undefined) return cached;
  // 乾 on this site is always the trigram / palace (乾宮, 乾山, 乾卦), never 乾燥: opencc turns a lone 乾 into 干
  // (owner 2027-01-01: 「"干"宫应该是"乾"宫」), so convert around it and keep it as written.
  const converted = text.includes("乾") ? text.split("乾").map((t) => convert(t)).join("乾") : convert(text);
  cache.set(text, converted);
  return converted;
}

const TEXT_PROPS = ["placeholder", "title", "aria-label", "alt"] as const;

export function simplify(node: ReactNode): ReactNode {
  if (typeof node === "string") return zh(node);
  if (Array.isArray(node)) {
    // JSX's implicit multi-children form (siblings written directly in markup, not built via
    // .map()) doesn't need keys — React exempts it from the key-list check. Once we run it
    // through .map() here, though, it becomes a plain array and React's dev-mode warning
    // treats it like any other list, flagging every element that lacks a key. Backfill an
    // index-based key on anything that doesn't already have one from its original JSX.
    return node.map((child, i) => {
      const converted = simplify(child);
      if (isValidElement(converted) && converted.key == null) {
        return cloneElement(converted, { key: i });
      }
      return converted;
    });
  }
  if (isValidElement(node)) {
    const props = node.props as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    let changed = false;
    for (const key of TEXT_PROPS) {
      const value = props[key];
      if (typeof value === "string") {
        const converted = zh(value);
        if (converted !== value) {
          patch[key] = converted;
          changed = true;
        }
      }
    }
    if (props.children !== undefined) {
      const converted = simplify(props.children as ReactNode);
      if (converted !== props.children) {
        patch.children = converted;
        changed = true;
      }
    }
    return changed ? cloneElement(node, patch) : node;
  }
  return node;
}
