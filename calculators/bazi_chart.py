#!/usr/bin/env python3
"""八字圖表 (Basic BaZi Chart) — four pillars + Ten Gods (十神), no interpretation/writing.

Validated 2026-07-10 against 樣本A's real chart (already seen in this project's
personal_directions.py samples): Hour 丙 -> 正官, Day 辛 -> 日主(self), Month 戊 -> 正印,
Year 辛 -> 比肩. All match.

Classical formulas used (public-domain, standard across any BaZi reference):
  - Five Elements per stem, Yin/Yang per stem
  - Ten Gods (十神): derived from the Day Master's relationship to another stem,
    using the five-element generation/control cycles and same/different polarity
"""
from dataclasses import dataclass
from datetime import datetime

from _samples import SAMPLE_BIRTHS  # private test charts, data/private/samples.json (gitignored)

import cnlunar

STEM_ELEMENT = {
    "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
    "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
}
STEM_YANG = {"甲": True, "乙": False, "丙": True, "丁": False, "戊": True,
             "己": False, "庚": True, "辛": False, "壬": True, "癸": False}

GENERATES = {"木": "火", "火": "土", "土": "金", "金": "水", "水": "木"}  # X generates value
CONTROLS = {"木": "土", "土": "水", "水": "火", "火": "金", "金": "木"}   # X controls value


def ten_god(day_master: str, other: str) -> str:
    """十神 of `other` stem, relative to `day_master` stem. Returns '日主' if other==day_master pillar itself."""
    dm_el, o_el = STEM_ELEMENT[day_master], STEM_ELEMENT[other]
    same_polarity = STEM_YANG[day_master] == STEM_YANG[other]
    if dm_el == o_el:
        return "比肩" if same_polarity else "劫財"
    if GENERATES[dm_el] == o_el:      # 我生
        return "食神" if same_polarity else "傷官"
    if GENERATES[o_el] == dm_el:      # 生我
        return "偏印" if same_polarity else "正印"
    if CONTROLS[dm_el] == o_el:       # 我克
        return "偏財" if same_polarity else "正財"
    if CONTROLS[o_el] == dm_el:       # 克我
        return "七殺" if same_polarity else "正官"
    raise AssertionError("unreachable")  # every stem pair matches exactly one case above


@dataclass
class BaziChart:
    year_stem: str; year_branch: str
    month_stem: str; month_branch: str
    day_stem: str; day_branch: str
    hour_stem: str; hour_branch: str
    ten_gods: dict  # {'year': label, 'month': label, 'day': '日主', 'hour': label}
    element_count: dict  # {'木':n, '火':n, '土':n, '金':n, '水':n} across all 4 stems + 4 branches' main qi


def calculate(birth_dt: datetime) -> BaziChart:
    lunar = cnlunar.Lunar(birth_dt, godType="8char")
    y_s, y_b = lunar.year8Char[0], lunar.year8Char[1]
    m_s, m_b = lunar.month8Char[0], lunar.month8Char[1]
    d_s, d_b = lunar.day8Char[0], lunar.day8Char[1]
    h_s, h_b = lunar.twohour8Char[0], lunar.twohour8Char[1]

    ten_gods = {
        "year": ten_god(d_s, y_s),
        "month": ten_god(d_s, m_s),
        "day": "日主",
        "hour": ten_god(d_s, h_s),
    }

    # Simple element tally across the 4 stems (branches carry multiple hidden stems;
    # left out of this count deliberately for a first version — stems only for now).
    element_count = {"木": 0, "火": 0, "土": 0, "金": 0, "水": 0}
    for s in (y_s, m_s, d_s, h_s):
        element_count[STEM_ELEMENT[s]] += 1

    return BaziChart(
        year_stem=y_s, year_branch=y_b, month_stem=m_s, month_branch=m_b,
        day_stem=d_s, day_branch=d_b, hour_stem=h_s, hour_branch=h_b,
        ten_gods=ten_gods, element_count=element_count,
    )


if __name__ == "__main__":
    r = calculate(SAMPLE_BIRTHS["A"])
    print("Year: ", r.year_stem, r.year_branch, "->", r.ten_gods["year"])
    print("Month:", r.month_stem, r.month_branch, "->", r.ten_gods["month"])
    print("Day:  ", r.day_stem, r.day_branch, "->", r.ten_gods["day"])
    print("Hour: ", r.hour_stem, r.hour_branch, "->", r.ten_gods["hour"])
    print("Elements:", r.element_count)

    expected = {"year": "比肩", "month": "正印", "day": "日主", "hour": "正官"}
    ok = r.ten_gods == expected
    print("PART: MATCH" if ok else f"PART: MISMATCH (expected {expected})")
