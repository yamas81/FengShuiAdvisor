#!/usr/bin/env python3
"""八字流年大運圖表 — Major Luck cycles (大運) + yearly Tai Sui (太岁) check.

Two parts, different confidence levels — be upfront about both:

PART A — 大運 (Major Luck, ~10-year periods): calculated with the standard
classical method (direction from gender + Year Stem Yin/Yang; starting age from
days-to-nearest-solar-term using real ephemeris dates via cnlunar; each
subsequent pillar steps through the 60-term stem-branch cycle). This is a
well-established public-domain formula and the solar-term dates are real
astronomical data, but it has NOT been cross-checked against one of the
owner's real 八字终身报告 samples yet (those reports are long, interpretive
documents — deliberately not mined for verbatim comparison; see personal_directions.py's
docstring for why). Treat Part A as "calculated correctly per standard method,
pending a real-example spot-check," not yet as fully confirmed.

PART B — 流年太岁 (yearly Tai Sui check for a given year): only the
universally-agreed classical relationships are included (值太岁/本命年, 冲太岁,
刑太岁, 害太岁) — these are consistent across every classical source. The
"破太岁" (break) relationship is deliberately left out because different
classical schools define it differently and mixing conventions risks being
wrong; the four included here are safe. This directly answers "which family
members are affected which years," which was the original ask.
"""
from dataclasses import dataclass
from datetime import datetime

from _samples import SAMPLE_BIRTHS  # private test charts, data/private/samples.json (gitignored)

import cnlunar

from bazi_chart import STEM_ELEMENT, STEM_YANG, ten_god

STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]


def _cycle_index(stem: str, branch: str) -> int:
    s, b = STEMS.index(stem), BRANCHES.index(branch)
    for i in range(60):
        if i % 10 == s and i % 12 == b:
            return i
    raise AssertionError("unreachable")


def _cycle_entry(i: int) -> str:
    return STEMS[i % 10] + BRANCHES[i % 12]


@dataclass
class LuckCycles:
    forward: bool
    start_age: float
    pillars: list  # [(age_start, age_end, ganzhi, ten_god_of_stem), ...]


def calculate_luck_cycles(birth_dt: datetime, is_male: bool, n_cycles: int = 8) -> LuckCycles:
    lunar = cnlunar.Lunar(birth_dt, godType="8char")
    year_stem = lunar.year8Char[0]
    month_stem, month_branch = lunar.month8Char[0], lunar.month8Char[1]
    day_stem = lunar.day8Char[0]

    forward = STEM_YANG[year_stem] == is_male  # 阳男阴女顺排, 阴男阳女逆排

    # 12 节 (odd solar-term entries: index 0,2,4,... in the 24-term list) for birth year
    # and the adjacent year, to make sure we find the nearest 节 across a year boundary.
    def jie_dates(year):
        terms = lunar.getSolarTermsDateList(year)
        return [datetime(year, m, d) for i, (m, d) in enumerate(terms) if i % 2 == 0]

    candidates = jie_dates(birth_dt.year - 1) + jie_dates(birth_dt.year) + jie_dates(birth_dt.year + 1)
    candidates.sort()

    if forward:
        future = [d for d in candidates if d > birth_dt]
        boundary = min(future)
        days = (boundary - birth_dt).total_seconds() / 86400
    else:
        past = [d for d in candidates if d < birth_dt]
        boundary = max(past)
        days = (birth_dt - boundary).total_seconds() / 86400

    start_age = days / 3  # classical: 3 days = 1 year

    start_index = _cycle_index(month_stem, month_branch)
    pillars = []
    for n in range(n_cycles):
        idx = start_index + (n + 1) if forward else start_index - (n + 1)
        ganzhi = _cycle_entry(idx)
        age_start = start_age + n * 10
        age_end = age_start + 10
        pillars.append((round(age_start, 1), round(age_end, 1), ganzhi, ten_god(day_stem, ganzhi[0])))

    return LuckCycles(forward=forward, start_age=round(start_age, 1), pillars=pillars)


# --- Part B: yearly Tai Sui check --------------------------------------------

SAN_XING_GROUPS = [{"寅", "巳", "申"}, {"丑", "戌", "未"}]  # 三刑 (triggered by any 2 of the 3 present)
ZI_XING = {"辰", "午", "酉", "亥"}  # 自刑 (self-punishment: same branch twice)
ZI_MAO_XING = {"子", "卯"}  # 子卯相刑 (mutual)
LIU_HAI = {"子": "未", "未": "子", "丑": "午", "午": "丑", "寅": "巳", "巳": "寅",
           "卯": "辰", "辰": "卯", "申": "亥", "亥": "申", "酉": "戌", "戌": "酉"}


def check_year_branch(person_year_branch: str, check_year_branch_: str) -> list:
    """Returns a list of relationship labels that apply for `check_year_branch_` relative
    to `person_year_branch` (a person's own Year Branch, i.e. their zodiac animal)."""
    labels = []
    p, y = person_year_branch, check_year_branch_

    if p == y:
        labels.append("值太岁 / 本命年")
    if BRANCHES.index(y) == (BRANCHES.index(p) + 6) % 12:
        labels.append("冲太岁")
    if p == y and p in ZI_XING:
        labels.append("刑太岁 (自刑)")
    elif {p, y} == ZI_MAO_XING:
        labels.append("刑太岁")
    else:
        for group in SAN_XING_GROUPS:
            if p in group and y in group and p != y:
                labels.append("刑太岁")
                break
    if LIU_HAI.get(p) == y:
        labels.append("害太岁")
    return labels


def year_branch_for(year: int) -> str:
    """Branch of a given Gregorian year (using the standard 1984=甲子 anchor)."""
    return BRANCHES[(year - 1984) % 12]


if __name__ == "__main__":
    lc = calculate_luck_cycles(SAMPLE_BIRTHS["A"], is_male=True)
    print(f"Direction: {'forward (顺排)' if lc.forward else 'backward (逆排)'}, starts age {lc.start_age}")
    for age_start, age_end, ganzhi, tg in lc.pillars:
        print(f"  age {age_start}-{age_end}: {ganzhi} ({tg})")

    print("\n--- Part B: yearly Tai Sui check, 樣本A (Year Branch 酉) ---")
    for year in range(2023, 2031):
        yb = year_branch_for(year)
        labels = check_year_branch("酉", yb)
        print(f"  {year} ({yb}): {', '.join(labels) if labels else '(no Tai Sui interaction)'}")
