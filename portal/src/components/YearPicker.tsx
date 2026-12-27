import { currentLiuNianYear } from "../lib/liuNian";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

// 今年 / 明年 chips (owner 2026-12-26: 「always have current year and next year as an option」). 今年 is the 流年 in force
// (立春-based, lib/liuNian.ts), so in January the chips still read e.g. 2026 / 2027 until 立春.
export default function YearPicker({ value, onPick, disabled }: { value: string | number; onPick: (y: string) => void; disabled?: boolean }) {
  const now = currentLiuNianYear();
  return simplify(
    <span className="inline-flex gap-1.5 flex-wrap">
      {[0, 1].map((k) => {
        const y = String(now + k);
        const on = String(value) === y;
        return (
          <button key={k} type="button" disabled={disabled} onClick={() => onPick(y)}
            className={"text-xs px-2.5 py-1 rounded-lg border disabled:opacity-50 " + (on ? "border-seal text-seal font-medium" : "border-black/10 dark:border-white/10 opacity-70 hover:opacity-100")}>
            {k === 0 ? tr("今年", "This year") : tr("明年", "Next year")} {y}
          </button>
        );
      })}
    </span>
  );
}
