import type { ReactNode } from "react";
import { simplify } from "../lib/simplify";

// 新版 layout pieces (owner 2026-12-20: 「I like the new layout in the preview」), shared by the pages that adopt it
// (擇日, 每日通勝, 個人吉方). They render only in the 新版 look (class g-only, see index.css html.theme-green); in the
// classic look they are display:none, so classic is unchanged. They carry the `hidden` attribute so Tailwind's
// space-y skips them in classic (no extra gaps); the 新版 CSS overrides it.

/** Numbered gold step badge + title + one-line subtitle. Without n, just the title. */
export function StepHead({ n, title, sub }: { n?: number; title: ReactNode; sub?: ReactNode }) {
  return simplify(
    <div hidden className="g-only g-stephead">
      {n !== undefined && <span className="g-badge">{n}</span>}
      <div>
        <p className="g-steptitle">{title}</p>
        {sub && <p className="g-stepsub">{sub}</p>}
      </div>
    </div>
  );
}

export interface ScoreTileProps {
  /** Small label above the big value, e.g. 找到 / 本命 / 命卦 */
  lab: string;
  /** The big value */
  num: ReactNode;
  /** Small text under the big value */
  sub?: string;
  eyebrow: string;
  verdict: ReactNode;
  /** good | bad | flat colours the verdict */
  tone?: "good" | "bad" | "flat";
  note?: ReactNode;
  banner?: ReactNode;
}

/** Gold score tile + verdict, optionally followed by a gold banner (e.g. 最推荐). */
export function ScoreTile({ lab, num, sub, eyebrow, verdict, tone = "good", note, banner }: ScoreTileProps) {
  return simplify(
    <div hidden className="g-only g-summary space-y-3">
      <div className="g-score">
        <div className="g-tile">
          <p className="g-tile-lab">{lab}</p>
          <p className="g-tile-num">{num}</p>
          {sub && <p className="g-tile-sub">{sub}</p>}
        </div>
        <div className="min-w-0">
          <p className="g-eyebrow">{eyebrow}</p>
          <p className={"g-verdict" + (tone === "bad" ? " g-bad" : tone === "flat" ? " g-flat" : "")}>{verdict}</p>
          {note && <div className="text-xs opacity-80 leading-relaxed">{note}</div>}
        </div>
      </div>
      {banner && <div className="g-banner">{banner}</div>}
    </div>
  );
}
