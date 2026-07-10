// Classical Eight Mansions (八宅) reference data — standard doctrine used across any
// Bazhai/Flying-Star reference, not specific to any one teacher's material. Star names
// and severity grades are the standard classical facts; the explanatory text below is
// written independently rather than copied from any single source, to stay clearly on
// the public-domain-facts side of things.

export const TWENTY_FOUR_MOUNTAINS: Record<string, string[]> = {
  N: ["壬", "子", "癸"],
  NE: ["丑", "艮", "寅"],
  E: ["甲", "卯", "乙"],
  SE: ["辰", "巽", "巳"],
  S: ["丙", "午", "丁"],
  SW: ["未", "坤", "申"],
  W: ["庚", "酉", "辛"],
  NW: ["戌", "乾", "亥"],
};

export interface DirectionMeta {
  star: string;
  severity: string;
  isGood: boolean;
  explanation: string;
}

export const DIRECTION_META: Record<string, DirectionMeta> = {
  生氣: {
    star: "貪狼",
    severity: "最吉",
    isGood: true,
    explanation: "有助提升活力、人際吸引力與事業進取心，適合作為主要起居或工作空間的朝向。",
  },
  延年: {
    star: "武曲",
    severity: "大吉",
    isGood: true,
    explanation: "有助家庭和睦、感情穩定與事業發展，適合作為夫妻臥室的朝向。",
  },
  天醫: {
    star: "巨門",
    severity: "中吉",
    isGood: true,
    explanation: "有助身體健康與情緒安穩，適合作為靜養、休息空間的朝向。",
  },
  伏位: {
    star: "輔弼",
    severity: "小吉",
    isGood: true,
    explanation: "有助情緒平穩與自信心建立，影響較為溫和。",
  },
  禍害: {
    star: "祿存",
    severity: "小凶",
    isGood: false,
    explanation: "易招惹口舌、拖延或輕微健康問題，不宜長時間面對此方位工作。",
  },
  六煞: {
    star: "文曲",
    severity: "中凶",
    isGood: false,
    explanation: "易影響情緒穩定與判斷力，也與人際紛爭有關，不宜作為主要工作方位。",
  },
  五鬼: {
    star: "廉貞",
    severity: "大凶",
    isGood: false,
    explanation: "易招惹脾氣暴躁、破財或人際衝突，宜避免作為長期停留的空間。",
  },
  絕命: {
    star: "破軍",
    severity: "最凶",
    isGood: false,
    explanation: "影響最為負面，可能牽涉健康、財運與人際關係，應盡量避免朝向此方位活動或睡眠。",
  },
};

export interface NineStarMeta {
  isGood: boolean;
  element: string;
  meaning: string;
}

export const NINE_STARS: Record<string, NineStarMeta> = {
  一白星: { isGood: true, element: "水", meaning: "主官運、名聲、人緣及貴人運。" },
  二黑星: { isGood: false, element: "土", meaning: "主病痛、破財及家宅不寧。" },
  三碧星: { isGood: false, element: "木", meaning: "主是非、官非及脾氣急躁。" },
  四綠星: { isGood: true, element: "木", meaning: "主文昌、才華、藝術及桃花。" },
  五黃星: { isGood: false, element: "土", meaning: "主意外、血光及破財，九星中最為忌諱。" },
  六白星: { isGood: true, element: "金", meaning: "主官運、事業、權力及貴人。" },
  七赤星: { isGood: false, element: "金", meaning: "主口舌、盜劫及破財。" },
  八白星: { isGood: true, element: "土", meaning: "主財運、產業及進財。" },
  九紫星: { isGood: true, element: "火", meaning: "主喜慶、桃花、人緣及貴人。" },
};
