#!/usr/bin/env python3
"""現時起卦 / 報數起卦 (Hexagram casting) — 梅花易数 (Plum Blossom Numerology) method.

This is a ~1000-year-old (Song dynasty) public-domain classical algorithm, used
identically across essentially every reference on this method — low ambiguity,
unlike some of the BaZi conventions elsewhere in this project. Implemented per
the standard method; not yet cross-checked against one of the owner's real
samples (none seen yet with worked casting examples), so treat as "standard
algorithm, pending a spot-check" like the other newly-built pieces.

Two casting modes:
  - 現時起卦 (cast from the current moment): uses year/month/day/hour branch numbers
  - 報數起卦 (cast from two reported numbers): user supplies two numbers directly
    (e.g. dice rolls, or "report any two numbers") — skips the calendar step
"""
from dataclasses import dataclass
from datetime import datetime

from _samples import SAMPLE_BIRTHS  # private test charts, data/private/samples.json (gitignored)

import cnlunar

# 先天八卦数 (Early Heaven trigram numbering) — specific to this divination method,
# NOT the same numbering used for the 8-mansion compass chart elsewhere in this project.
TRIGRAM_BY_NUMBER = {1: "乾", 2: "兌", 3: "離", 4: "震", 5: "巽", 6: "坎", 7: "艮", 8: "坤"}
TRIGRAM_LINES = {  # (bottom, middle, top): True=solid(yang), False=broken(yin)
    "乾": (True, True, True), "兌": (True, True, False), "離": (True, False, True),
    "震": (True, False, False), "巽": (False, True, True), "坎": (False, True, False),
    "艮": (False, False, True), "坤": (False, False, False),
}
BRANCH_NUMBER = {b: i + 1 for i, b in enumerate(
    ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"])}


@dataclass
class Hexagram:
    upper: str
    lower: str
    moving_line: int  # 1-6, counting from the bottom
    changed_upper: str
    changed_lower: str


def _mod_nonzero(n: int, m: int) -> int:
    r = n % m
    return m if r == 0 else r


def _trigram_from_lines(lines: tuple) -> str:
    for name, l in TRIGRAM_LINES.items():
        if l == lines:
            return name
    raise AssertionError("unreachable")


def _flip_line(trigram: str, position: int) -> str:
    """position: 0=bottom, 1=middle, 2=top of this trigram."""
    lines = list(TRIGRAM_LINES[trigram])
    lines[position] = not lines[position]
    return _trigram_from_lines(tuple(lines))


def cast_from_numbers(n1: int, n2: int, n3: int = None) -> Hexagram:
    """报数起卦: n1 -> upper trigram number, n2 -> lower trigram number.
    If n3 given, it's used for the moving line; otherwise (n1+n2) is used."""
    upper = TRIGRAM_BY_NUMBER[_mod_nonzero(n1, 8)]
    lower = TRIGRAM_BY_NUMBER[_mod_nonzero(n2, 8)]
    moving = _mod_nonzero(n3 if n3 is not None else n1 + n2, 6)
    return _build_hexagram(upper, lower, moving)


def cast_from_phone_number(phone: str) -> Hexagram:
    """電話起卦: classical method — split the digits into two halves, sum each half
    for the upper/lower trigram numbers, sum of all digits for the moving line."""
    digits = [int(c) for c in phone if c.isdigit()]
    if len(digits) < 2:
        raise ValueError("phone number must have at least 2 digits")
    mid = len(digits) // 2
    first_half, second_half = digits[:mid] if mid else digits[:1], digits[mid:] if mid else digits[1:]
    n1 = sum(first_half)
    n2 = sum(second_half)
    n3 = sum(digits)
    return cast_from_numbers(n1, n2, n3)


def cast_manual(upper: str, lower: str, moving_line: int) -> Hexagram:
    """指定起卦: directly specify the two trigrams and moving line (1-6) yourself."""
    if upper not in TRIGRAM_LINES or lower not in TRIGRAM_LINES:
        raise ValueError(f"trigram must be one of {list(TRIGRAM_LINES)}")
    if not 1 <= moving_line <= 6:
        raise ValueError("moving_line must be 1-6")
    return _build_hexagram(upper, lower, moving_line)


def cast_from_datetime(dt: datetime) -> Hexagram:
    """現時起卦: cast using the lunar year/month/day/hour of the given moment."""
    lunar = cnlunar.Lunar(dt, godType="8char")
    year_branch = lunar.year8Char[1]
    year_n = BRANCH_NUMBER[year_branch]
    month_n = lunar.lunarMonth  # lunar month number (leap month handling per cnlunar)
    day_n = lunar.lunarDay
    hour_branch = lunar.twohour8Char[1]
    hour_n = BRANCH_NUMBER[hour_branch]

    upper = TRIGRAM_BY_NUMBER[_mod_nonzero(year_n + month_n + day_n, 8)]
    lower = TRIGRAM_BY_NUMBER[_mod_nonzero(year_n + month_n + day_n + hour_n, 8)]
    moving = _mod_nonzero(year_n + month_n + day_n + hour_n, 6)
    return _build_hexagram(upper, lower, moving)


def _build_hexagram(upper: str, lower: str, moving_line: int) -> Hexagram:
    # moving_line 1-3 = lower trigram (bottom to top), 4-6 = upper trigram
    if moving_line <= 3:
        changed_lower = _flip_line(lower, moving_line - 1)
        changed_upper = upper
    else:
        changed_upper = _flip_line(upper, moving_line - 4)
        changed_lower = lower
    return Hexagram(upper=upper, lower=lower, moving_line=moving_line,
                     changed_upper=changed_upper, changed_lower=changed_lower)


if __name__ == "__main__":
    # Sanity check: numbers chosen so the mod-8/mod-6 arithmetic is easy to verify by hand.
    h = cast_from_numbers(3, 5, 2)
    assert h.upper == "離" and h.lower == "巽" and h.moving_line == 2, h
    print("報數起卦 sanity check OK:", h)

    h2 = cast_from_datetime(SAMPLE_BIRTHS["A"])
    print("現時起卦 example ([出生時間已移除]):", h2)
