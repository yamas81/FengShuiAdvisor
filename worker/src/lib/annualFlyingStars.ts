// 流年九星飛星圖 (annual Nine Star Flying Chart) — classical 玄空飛星 "元旦盤" mechanical
// calculation, distinct from and much simpler than the "宅向飛星佈局" (house-facing flying
// star layout), which needs the property's own facing direction and construction period
// and is NOT what this module computes.
//
// Verified against the owner's real 2024年風水圖 sample (乾4/坎8/艮6/兌5/中3/震1/坤9/離7/巽2)
// before trusting it — exact match on all 8 outer palaces plus the center. Also
// cross-checked against a real 2026丙午年 sample (中宮1, NW2/N6/NE4/W3/E8/SW7/S5/SE9) —
// this calculation function was already correct; the bug the owner spotted (2026-07-11)
// was purely in the frontend's palace-key mapping (see PersonalDirections.tsx).
const NUMBER_STAR_NAME: Record<number, string> = {
  1: "一白", 2: "二黑", 3: "三碧", 4: "四綠", 5: "五黃", 6: "六白", 7: "七赤", 8: "八白", 9: "九紫",
};

function mod1to9(n: number): number {
  return (((n - 1) % 9) + 9) % 9 + 1;
}

// Anchor: 2024's center star is confirmed 三碧 (3) from the real sample; the center
// star decreases by 1 each subsequent year (retrograde), wrapping 1 -> 9.
function centerStarForYear(year: number): number {
  return mod1to9(3 - (year - 2024));
}

// Fixed 元旦盤 walking order used whenever a single number "flies" through the 9
// palaces — confirmed by matching all 8 outer palaces of the real 2024 sample exactly.
const FLYING_ORDER = ["乾", "兌", "艮", "離", "坎", "坤", "震", "巽"] as const;

export interface AnnualFlyingStars {
  year: number;
  center: number;
  centerName: string;
  palaces: Record<string, { number: number; name: string }>;
}

export function calculateAnnualFlyingStars(year: number): AnnualFlyingStars {
  const center = centerStarForYear(year);
  const palaces: Record<string, { number: number; name: string }> = {};
  FLYING_ORDER.forEach((direction, i) => {
    const n = mod1to9(center + i + 1);
    palaces[direction] = { number: n, name: NUMBER_STAR_NAME[n] };
  });
  return { year, center, centerName: NUMBER_STAR_NAME[center], palaces };
}
