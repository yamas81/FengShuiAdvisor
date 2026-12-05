#!/usr/bin/env python3
"""个人吉方 (Personal Auspicious Directions) calculator.

Part 1 — 贵人/驿马/桃花/文昌: validated 2026-07-10 against 5 real ground-truth
samples from `00. Courses/99. 分析盘/01. 八字盘/個人吉方 - *.pdf` — exact match
on all 5 (day-stem-derived: 贵人/文昌; year-branch-derived: 驿马/桃花).

Part 2 — 個人吉凶方配24山 (8-direction compass chart, 命卦-based): the owner
shared a real chart for 樣本A (born 1981, male). The life-gua formula gives 1
(坎) for that birth data, matching the chart's own "本命卦" label. The 8-way
good/bad table was then derived FROM that one confirmed real chart (by
comparing which of the 8 trigrams differ on which lines) rather than recalled
from memory, then checked for internal consistency (every pair agrees on its
label from both directions, and the two groups of 4 split correctly) — see
`docs/` change log 2026-07-10 for the derivation notes.

Classical formulas used throughout (public-domain traditional BaZi/Bazhai
tables, standard across any Eight-Mansions feng shui reference — not specific
to any one teacher's material):
  - 天乙贵人 (Nobleman) / 文昌贵人 (Scholar Star): keyed by Day Stem
  - 驿马 (Travel Horse) / 桃花 (Peach Blossom): keyed by Year Branch's 三合 group
  - 命卦 (Life Gua): keyed by birth year + gender
  - 8-direction good/bad table: keyed by 命卦, one of 8 standard tables
"""
from dataclasses import dataclass
from datetime import datetime

from _samples import SAMPLE_BIRTHS  # private test charts, data/private/samples.json (gitignored)

import cnlunar

# --- Part 2: life-gua + 8-direction table -----------------------------------

TRIGRAM_BITS = {  # (top, mid, bottom) line: True=solid(yang), False=broken(yin)
    "乾": (True, True, True), "兑": (False, True, True), "离": (True, False, True),
    "震": (False, False, True), "巽": (True, True, False), "坎": (False, True, False),
    "艮": (True, False, False), "坤": (False, False, False),
}
TRIGRAM_DIRECTION = {
    "乾": "NW", "兑": "W", "离": "S", "震": "E",
    "巽": "SE", "坎": "N", "艮": "NE", "坤": "SW",
}
GUA_TRIGRAM = {1: "坎", 2: "坤", 3: "震", 4: "巽", 6: "乾", 7: "兑", 8: "艮", 9: "离"}

# Rule mapping (which lines differ) -> fortune label. Derived from, and
# verified against, the real confirmed chart for life-gua 1 (坎).
_DIFF_TO_LABEL = {
    (False, False, False): "伏位",
    (True, False, False): "生氣",
    (False, True, False): "絕命",
    (False, False, True): "禍害",
    (True, True, False): "五鬼",
    (True, False, True): "六煞",
    (False, True, True): "天醫",
    (True, True, True): "延年",
}


def life_gua(birth_year: int, is_male: bool) -> int:
    """命卦 (Life Gua number 1-9, excluding 5 which is remapped by convention)."""
    n = birth_year
    while n >= 10:
        n = sum(int(c) for c in str(n))
    gua = (11 - n) if is_male else (n + 4)
    if gua >= 10:
        gua -= 9
    if gua == 5:
        gua = 2 if is_male else 8
    return gua


def eight_directions(gua: int) -> dict:
    """Returns {compass_direction: fortune_label} for all 8 directions, given a life-gua."""
    self_tri = GUA_TRIGRAM[gua]
    self_bits = TRIGRAM_BITS[self_tri]
    result = {}
    for tri, bits in TRIGRAM_BITS.items():
        diff = tuple(a != b for a, b in zip(self_bits, bits))
        result[TRIGRAM_DIRECTION[tri]] = _DIFF_TO_LABEL[diff]
    return result

GUI_REN = {  # 天乙贵人: day stem -> {branch, branch}
    "甲": {"丑", "未"}, "戊": {"丑", "未"}, "庚": {"丑", "未"},
    "乙": {"子", "申"}, "己": {"子", "申"},
    "丙": {"亥", "酉"}, "丁": {"亥", "酉"},
    "辛": {"寅", "午"},
    "壬": {"巳", "卯"}, "癸": {"巳", "卯"},
}

WEN_CHANG = {  # 文昌贵人: day stem -> branch
    "甲": "巳", "乙": "午", "丙": "申", "丁": "酉", "戊": "申",
    "己": "酉", "庚": "亥", "辛": "子", "壬": "寅", "癸": "卯",
}

SAN_HE_GROUP = {
    "申": "申子辰", "子": "申子辰", "辰": "申子辰",
    "寅": "寅午戌", "午": "寅午戌", "戌": "寅午戌",
    "巳": "巳酉丑", "酉": "巳酉丑", "丑": "巳酉丑",
    "亥": "亥卯未", "卯": "亥卯未", "未": "亥卯未",
}
YI_MA = {"申子辰": "寅", "寅午戌": "申", "巳酉丑": "亥", "亥卯未": "巳"}
TAO_HUA = {"申子辰": "酉", "寅午戌": "卯", "巳酉丑": "午", "亥卯未": "子"}


@dataclass
class PersonalDirections:
    day_stem: str
    day_branch: str
    year_stem: str
    year_branch: str
    gui_ren: set
    yi_ma: str
    tao_hua: str
    wen_chang: str
    gua: int
    directions: dict  # {compass_direction: fortune_label}, all 8


def calculate(birth_dt: datetime, is_male: bool) -> PersonalDirections:
    """birth_dt must be the true solar/civil birth date+time (no timezone handling here —
    caller is responsible for passing local birth time as-is, matching how the source
    reports were generated)."""
    lunar = cnlunar.Lunar(birth_dt, godType="8char")
    year_stem, year_branch = lunar.year8Char[0], lunar.year8Char[1]
    day_stem, day_branch = lunar.day8Char[0], lunar.day8Char[1]

    group = SAN_HE_GROUP[year_branch]
    gua = life_gua(birth_dt.year, is_male)
    return PersonalDirections(
        day_stem=day_stem,
        day_branch=day_branch,
        year_stem=year_stem,
        year_branch=year_branch,
        gui_ren=GUI_REN[day_stem],
        yi_ma=YI_MA[group],
        tao_hua=TAO_HUA[group],
        wen_chang=WEN_CHANG[day_stem],
        gua=gua,
        directions=eight_directions(gua),
    )


if __name__ == "__main__":
    # Part 1 regression check against the 5 validated ground-truth samples.
    cases = [
        (SAMPLE_BIRTHS["A"], True, {"午", "寅"}, "亥", "午", "子"),
        (SAMPLE_BIRTHS["C"], True, {"丑", "未"}, "寅", "酉", "申"),
        (SAMPLE_BIRTHS["D"], False, {"丑", "未"}, "巳", "子", "巳"),
        (SAMPLE_BIRTHS["B"], False, {"子", "申"}, "巳", "子", "午"),
        (SAMPLE_BIRTHS["X"], False, {"卯", "巳"}, "巳", "子", "卯"),
    ]
    all_ok = True
    for dt, is_male, exp_gui_ren, exp_yi_ma, exp_tao_hua, exp_wen_chang in cases:
        r = calculate(dt, is_male)
        ok = (r.gui_ren == exp_gui_ren and r.yi_ma == exp_yi_ma
              and r.tao_hua == exp_tao_hua and r.wen_chang == exp_wen_chang)
        all_ok &= ok
        print(dt.date(), "day_stem=", r.day_stem, "year_branch=", r.year_branch,
              "->", "OK" if ok else f"MISMATCH (got gui_ren={r.gui_ren} yi_ma={r.yi_ma} "
                                     f"tao_hua={r.tao_hua} wen_chang={r.wen_chang})")
    print("PART 1: ALL 5 SAMPLES MATCH" if all_ok else "PART 1: REGRESSION FAILURE")

    # Part 2 regression check: 樣本A (1981, male) -> confirmed real chart.
    expected_chart = {
        "N": "伏位", "NE": "五鬼", "E": "天醫", "SE": "生氣",
        "S": "延年", "SW": "絕命", "W": "禍害", "NW": "六煞",
    }
    r = calculate(SAMPLE_BIRTHS["A"], True)
    part2_ok = (r.gua == 1 and r.directions == expected_chart)
    print("PART 2 (life-gua=1, 樣本A chart):", "OK" if part2_ok else f"MISMATCH: gua={r.gua} directions={r.directions}")
