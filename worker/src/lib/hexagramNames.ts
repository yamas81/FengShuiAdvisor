// Standard King Wen 64-hexagram naming table (upper trigram x lower trigram -> name).
// Classical public-domain content — verified against 10 real cast examples across
// 4 owner-provided sample reports (本卦/互卦/變卦 in each), 100% match before trusting it.
export const HEXAGRAM_NAME: Record<string, Record<string, string>> = {
  乾: { 乾: "乾為天", 兌: "天澤履", 離: "天火同人", 震: "天雷无妄", 巽: "天風姤", 坎: "天水訟", 艮: "天山遯", 坤: "天地否" },
  兌: { 乾: "澤天夬", 兌: "兌為澤", 離: "澤火革", 震: "澤雷隨", 巽: "澤風大過", 坎: "澤水困", 艮: "澤山咸", 坤: "澤地萃" },
  離: { 乾: "火天大有", 兌: "火澤睽", 離: "離為火", 震: "火雷噬嗑", 巽: "火風鼎", 坎: "火水未濟", 艮: "火山旅", 坤: "火地晉" },
  震: { 乾: "雷天大壯", 兌: "雷澤歸妹", 離: "雷火豐", 震: "震為雷", 巽: "雷風恆", 坎: "雷水解", 艮: "雷山小過", 坤: "雷地豫" },
  巽: { 乾: "風天小畜", 兌: "風澤中孚", 離: "風火家人", 震: "風雷益", 巽: "巽為風", 坎: "風水渙", 艮: "風山漸", 坤: "風地觀" },
  坎: { 乾: "水天需", 兌: "水澤節", 離: "水火既濟", 震: "水雷屯", 巽: "水風井", 坎: "坎為水", 艮: "水山蹇", 坤: "水地比" },
  艮: { 乾: "山天大畜", 兌: "山澤損", 離: "山火賁", 震: "山雷頤", 巽: "山風蠱", 坎: "山水蒙", 艮: "艮為山", 坤: "山地剝" },
  坤: { 乾: "地天泰", 兌: "地澤臨", 離: "地火明夷", 震: "地雷復", 巽: "地風升", 坎: "地水師", 艮: "地山謙", 坤: "坤為地" },
};

export function hexagramName(upper: string, lower: string): string {
  return HEXAGRAM_NAME[upper][lower];
}
