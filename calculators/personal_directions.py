#!/usr/bin/env python3
"""个人吉方 (Personal Auspicious Directions) — 贵人/驿马/桃花/文昌 calculator.

Validated 2026-07-10 against 5 real ground-truth samples from
`00. Courses/99. 分析盘/01. 八字盘/個人吉方 - *.pdf` — exact match on all 5
(day-stem-derived: 贵人/文昌; year-branch-derived: 驿马/桃花).

Classical formulas used (public-domain traditional BaZi tables, not this
project's invention):
  - 天乙贵人 (Nobleman): keyed by Day Stem
  - 文昌贵人 (Scholar Star): keyed by Day Stem
  - 驿马 (Travel Horse) / 桃花 (Peach Blossom): keyed by Year Branch's 三合 group

NOT yet included: the fuller 個人吉凶方配24山 (8-mansion / 24-mountain compass
mapping) — needs either positional OCR reconstruction of the source diagrams
or manual verification; deliberately left out rather than guessed.
"""
from dataclasses import dataclass
from datetime import datetime

import cnlunar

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


def calculate(birth_dt: datetime) -> PersonalDirections:
    """birth_dt must be the true solar/civil birth date+time (no timezone handling here —
    caller is responsible for passing local birth time as-is, matching how the source
    reports were generated)."""
    lunar = cnlunar.Lunar(birth_dt, godType="8char")
    year_stem, year_branch = lunar.year8Char[0], lunar.year8Char[1]
    day_stem, day_branch = lunar.day8Char[0], lunar.day8Char[1]

    group = SAN_HE_GROUP[year_branch]
    return PersonalDirections(
        day_stem=day_stem,
        day_branch=day_branch,
        year_stem=year_stem,
        year_branch=year_branch,
        gui_ren=GUI_REN[day_stem],
        yi_ma=YI_MA[group],
        tao_hua=TAO_HUA[group],
        wen_chang=WEN_CHANG[day_stem],
    )


if __name__ == "__main__":
    # Regression check against the 5 validated ground-truth samples.
    cases = [
        (datetime(1981, 10, 20, 16, 49), {"午", "寅"}, "亥", "午", "子"),
        (datetime(2008, 4, 28, 4, 25), {"丑", "未"}, "寅", "酉", "申"),
        (datetime(2011, 3, 30, 19, 18), {"丑", "未"}, "巳", "子", "巳"),
        (datetime(1979, 10, 15, 19, 20), {"子", "申"}, "巳", "子", "午"),
        (datetime(1955, 4, 2, 7, 0), {"卯", "巳"}, "巳", "子", "卯"),
    ]
    all_ok = True
    for dt, exp_gui_ren, exp_yi_ma, exp_tao_hua, exp_wen_chang in cases:
        r = calculate(dt)
        ok = (r.gui_ren == exp_gui_ren and r.yi_ma == exp_yi_ma
              and r.tao_hua == exp_tao_hua and r.wen_chang == exp_wen_chang)
        all_ok &= ok
        print(dt.date(), "day_stem=", r.day_stem, "year_branch=", r.year_branch,
              "->", "OK" if ok else f"MISMATCH (got gui_ren={r.gui_ren} yi_ma={r.yi_ma} "
                                     f"tao_hua={r.tao_hua} wen_chang={r.wen_chang})")
    print("ALL 5 SAMPLES MATCH" if all_ok else "REGRESSION FAILURE")
