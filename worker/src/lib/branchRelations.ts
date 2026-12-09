// 干支關係 — single source of truth (2026-12-05 audit). Every table below is from 八字秘诀 1-168.pdf
// pp.6-21 (PDF page numbers): 地支藏天干/六合 p.6, 合化/三合 p.7, 三合 meanings/三會 p.8, 暗合/六沖 p.9,
// 沖 pp.10-11, 刑 pp.12-13, 害 p.14, 六合相害/破 p.15, 六破 + 合刑沖破害速查表 p.16. Rules on 半合/拱 and
// adjacency come from 超越命運終極班 2023讲义 pp.61-68: 天干五合 and 地支六合 only between neighbours
// (隔位不合); 三合 may be 隔位; 半合 needs one of 子午卯酉, otherwise it is 拱 (does not 化).
// Owner rulings (2026-12-05) where the books are silent: relations between NON-adjacent pillars count
// but are weaker (隔一柱 < 相鄰, 隔兩柱 weakest); 暗合 is shown; 拱 is a weak, latent 合.

export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

export const STEM_HE: Record<string, { partner: string; element: string }> = {
  甲: { partner: "己", element: "土" }, 己: { partner: "甲", element: "土" },
  乙: { partner: "庚", element: "金" }, 庚: { partner: "乙", element: "金" },
  丙: { partner: "辛", element: "水" }, 辛: { partner: "丙", element: "水" },
  丁: { partner: "壬", element: "木" }, 壬: { partner: "丁", element: "木" },
  戊: { partner: "癸", element: "火" }, 癸: { partner: "戊", element: "火" },
};
export const STEM_CHONG: Record<string, string> = { 甲: "庚", 庚: "甲", 乙: "辛", 辛: "乙", 丙: "壬", 壬: "丙", 丁: "癸", 癸: "丁" };

// 六合 (p.6). 午未 = 日/月 in 八字秘诀 (no element); 讲义 p.68 gives 化火 — element kept null here
// (display), the 合化 code in yongShen.ts uses 火 per p.68.
export const LIU_HE: Record<string, { partner: string; element: string | null }> = {
  子: { partner: "丑", element: "土" }, 丑: { partner: "子", element: "土" },
  寅: { partner: "亥", element: "木" }, 亥: { partner: "寅", element: "木" },
  卯: { partner: "戌", element: "火" }, 戌: { partner: "卯", element: "火" },
  辰: { partner: "酉", element: "金" }, 酉: { partner: "辰", element: "金" },
  巳: { partner: "申", element: "水" }, 申: { partner: "巳", element: "水" },
  午: { partner: "未", element: null }, 未: { partner: "午", element: null },
};

// 三合 (p.7) and 三會 (p.8, with its season rule: 「寅卯辰為東方木、秋不會木局 … 差一字而不成」).
export const SAN_HE: { group: string; element: string }[] = [
  { group: "申子辰", element: "水" }, { group: "亥卯未", element: "木" },
  { group: "寅午戌", element: "火" }, { group: "巳酉丑", element: "金" },
];
export const SAN_HUI: { group: string; element: string; blockedByMonth: string }[] = [
  { group: "寅卯辰", element: "木", blockedByMonth: "申酉戌" }, // 秋不會木局
  { group: "巳午未", element: "火", blockedByMonth: "亥子丑" }, // 冬不會火局
  { group: "申酉戌", element: "金", blockedByMonth: "寅卯辰" }, // 春不會金局
  { group: "亥子丑", element: "水", blockedByMonth: "巳午未" }, // 夏不會水局
];
export const DI_WANG = new Set(["子", "午", "卯", "酉"]);

export function sanHeOf(b: string) {
  return SAN_HE.find((g) => g.group.includes(b));
}

const HAI: Record<string, string> = { 子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅", 卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉" };
const PO: Record<string, string> = { 子: "酉", 酉: "子", 丑: "辰", 辰: "丑", 寅: "亥", 亥: "寅", 卯: "午", 午: "卯", 巳: "申", 申: "巳", 未: "戌", 戌: "未" };
// 三刑 (p.12-13): any two of 寅巳申 (無恩之刑) or 丑戌未 (持勢之刑); 子卯 (無禮之刑); 自刑 辰午酉亥.
export const SAN_XING_GROUPS = ["寅巳申", "丑戌未"];
export const ZI_XING = "辰午酉亥";
// 暗合 (p.9): 寅丑 (藏干甲己), 申卯 (乙庚祿), 亥午 (丁壬祿), 子巳 (戊癸祿), 寅午 (甲己祿), 巳酉 (丙辛祿).
export const AN_HE_PAIRS: [string, string][] = [["寅", "丑"], ["申", "卯"], ["亥", "午"], ["子", "巳"], ["寅", "午"], ["巳", "酉"]];

export const isChong = (a: string, b: string) => BRANCHES.indexOf(b) === (BRANCHES.indexOf(a) + 6) % 12;
export const isHai = (a: string, b: string) => HAI[a] === b;
export const isPo = (a: string, b: string) => PO[a] === b;
export const isLiuHe = (a: string, b: string) => LIU_HE[a]?.partner === b;
export const isAnHe = (a: string, b: string) => AN_HE_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export type XingType = "三刑" | "子卯刑" | "自刑";
export function xingType(a: string, b: string): XingType | null {
  if (a === b) return ZI_XING.includes(a) ? "自刑" : null;
  if ((a === "子" && b === "卯") || (a === "卯" && b === "子")) return "子卯刑";
  if (SAN_XING_GROUPS.some((g) => g.includes(a) && g.includes(b))) return "三刑";
  return null;
}
export const isXing = (a: string, b: string) => xingType(a, b) !== null;

/** Two branches of one 三合 group: 半合 when one is 子午卯酉, else 拱 (weak, latent 合). */
export function banHeType(a: string, b: string): "半合" | "拱合" | null {
  if (a === b) return null;
  const g = sanHeOf(a);
  if (!g || !g.group.includes(b)) return null;
  return DI_WANG.has(a) || DI_WANG.has(b) ? "半合" : "拱合";
}

export type PairRelationType =
  | "天干合" | "天干遙合" | "地支六合" | "地支遙合" | "地支三合(半合)" | "地支拱合" | "地支六沖" | "地支六害" | "地支六破"
  | "地支三刑" | "地支自刑" | "地支子卯刑" | "地支暗合";

export interface PairRelation { type: PairRelationType; detail: string }

/**
 * Relations between two pillars. `adjacent` = neighbouring pillars: 天干五合 and 地支六合 only form
 * (and may 化) between neighbours (讲义 pp.61, 68); between non-neighbours they are shown as 遙合 (never 化),
 * as the teacher's software prints them (天干 e.g. 「辛丙遙合」; 地支 e.g. 「酉辰遙合」, owner ruling 2026-12-09).
 * Everything else is checked for any pair.
 */
export function pairRelations(a: { stem: string; branch: string }, b: { stem: string; branch: string }, adjacent: boolean): PairRelation[] {
  const out: PairRelation[] = [];
  const x = a.branch, y = b.branch;
  if (STEM_HE[a.stem]?.partner === b.stem) {
    // Neighbours 合 (and may 化); non-neighbours only 遙合 — never 化 (讲义 p.61 隔位不合), shown as weak
    // per the owner's non-adjacent ruling; the teacher's chart prints e.g. 「辛丙遙合」 for 年干辛/時干丙.
    if (adjacent) out.push({ type: "天干合", detail: `${a.stem}${b.stem}合${STEM_HE[a.stem].element}` });
    else out.push({ type: "天干遙合", detail: `${a.stem}${b.stem}遙合（隔柱，不化，力量較弱）` });
  }
  if (adjacent && isLiuHe(x, y)) {
    out.push({ type: "地支六合", detail: `${x}${y}合${LIU_HE[x].element ?? ""}` });
  } else if (isLiuHe(x, y)) {
    out.push({ type: "地支遙合", detail: `${x}${y}遙合（隔柱，不化，力量較弱）` });
  } else {
    const bh = banHeType(x, y);
    if (bh === "半合") out.push({ type: "地支三合(半合)", detail: `${x}${y}半合${sanHeOf(x)!.element}` });
    if (bh === "拱合") out.push({ type: "地支拱合", detail: `${x}${y}拱${sanHeOf(x)!.element}（力量較弱）` });
  }
  if (isAnHe(x, y)) out.push({ type: "地支暗合", detail: `${x}${y}暗合` });
  if (isChong(x, y)) out.push({ type: "地支六沖", detail: `${x}${y}沖` });
  if (isHai(x, y)) out.push({ type: "地支六害", detail: `${x}${y}害` });
  if (isPo(x, y)) out.push({ type: "地支六破", detail: `${x}${y}破` });
  const xt = xingType(x, y);
  if (xt === "自刑") out.push({ type: "地支自刑", detail: `${x}${y}自刑` });
  if (xt === "子卯刑") out.push({ type: "地支子卯刑", detail: `${x}${y}相刑` });
  if (xt === "三刑") out.push({ type: "地支三刑", detail: `${x}${y}相刑` });
  return out;
}

export type GroupRelationType = "三合局" | "三會局" | "三刑全";
export interface GroupRelation { type: GroupRelationType; positions: string[]; chars: string; element?: string; detail: string }

/** Whole-chart groups: all three branches present anywhere (三合 may be 隔位, p.65; 三會 差一字而不成). */
export function groupRelations(branches: { label: string; branch: string }[], monthBranch: string): GroupRelation[] {
  const out: GroupRelation[] = [];
  const pick = (group: string) => {
    const pos: { label: string; branch: string }[] = [];
    for (const ch of group) {
      const p = branches.find((b) => b.branch === ch && !pos.includes(b));
      if (!p) return null;
      pos.push(p);
    }
    return pos;
  };
  for (const g of SAN_HUI) {
    const pos = pick(g.group);
    if (pos && !g.blockedByMonth.includes(monthBranch)) {
      out.push({ type: "三會局", positions: pos.map((p) => p.label), chars: g.group, element: g.element, detail: `${g.group}三會${g.element}局（力量最大）` });
    }
  }
  for (const g of SAN_HE) {
    const pos = pick(g.group);
    if (pos) out.push({ type: "三合局", positions: pos.map((p) => p.label), chars: g.group, element: g.element, detail: `${g.group}三合${g.element}局` });
  }
  for (const g of SAN_XING_GROUPS) {
    const pos = pick(g);
    if (pos) out.push({ type: "三刑全", positions: pos.map((p) => p.label), chars: g, detail: `${g}三刑見全（${g === "寅巳申" ? "無恩之刑" : "持勢之刑"}），較一般相刑更重` });
  }
  return out;
}
