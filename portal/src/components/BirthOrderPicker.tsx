import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

// 胎次 (owner 2026-12-28, replaces the 雙胞胎 checkbox; the teacher's software asks 無/雙胞胎/三胞胎/四胞胎).
// 1 = single or first-born: the normal chart. 2nd-born: 日柱 moves to the next 干支 (course, 辅导班 twins Q&A);
// 3rd / 4th: +2 / +3 (owner ruling extending the same rule). The worker does the shift; this only picks the number.
const ORDERS = [
  { n: 1, label: tr("第一", "1st") },
  { n: 2, label: tr("第二", "2nd") },
  { n: 3, label: tr("第三", "3rd") },
  { n: 4, label: tr("第四", "4th") },
];

export function BirthOrderPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return simplify(
    <div className="text-xs">
      <div className="flex items-center gap-2 flex-wrap">
        <span>{tr("胎次", "Birth order")}</span>
        <div className="flex gap-1" role="radiogroup" aria-label={tr("胎次", "Birth order")}>
          {ORDERS.map((o) => (
            <button
              key={o.n}
              type="button"
              role="radio"
              aria-checked={value === o.n}
              onClick={() => onChange(o.n)}
              className={
                "px-2.5 py-1 rounded border " +
                (value === o.n ? "bg-gold text-white border-gold" : "border-black/10 dark:border-white/10")
              }
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 opacity-60">
        {tr(
          "一般人或雙胞胎/多胞胎中第一個出生的，選「第一」就好。第二個出生的，日柱改用下一個干支；第三、第四個依次再往後推（年、月、時不變，龍鳳胎一樣）。",
          "Leave this on 1st unless you're a twin or triplet born later than your sibling. For a later-born child the chart's day is moved on by one step per position (the year, month and hour stay the same), which is how the tradition tells twins' charts apart."
        )}
      </p>
    </div>
  );
}

/** Short tag for lists and the chart header: "" for the first-born, else e.g. 「多胞胎・第二個」. */
export function birthOrderTag(n: number | undefined): string {
  return n && n > 1 ? tr(`多胞胎・第${["", "一", "二", "三", "四"][n]}個`, `${["", "1st", "2nd", "3rd", "4th"][n]}-born twin/triplet`) : "";
}
