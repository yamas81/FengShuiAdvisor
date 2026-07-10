#!/usr/bin/env python3
"""Combined report: ties together the 3 validated 八字-related calculators into one
person profile, so a birth date/time/gender produces everything at once instead of
running 3 separate scripts. Nothing new calculated here — just combining already-
validated pieces (see each module's own docstring for what's confirmed vs. pending).
"""
import argparse
from datetime import datetime

from bazi_chart import calculate as calc_chart
from bazi_luck_cycles import calculate_luck_cycles, check_year_branch, year_branch_for
from personal_directions import calculate as calc_directions


def full_report(birth_dt: datetime, is_male: bool, years_to_check: range = None):
    chart = calc_chart(birth_dt)
    directions = calc_directions(birth_dt, is_male)
    luck = calculate_luck_cycles(birth_dt, is_male)

    print("=" * 60)
    print(f"八字圖表  (Birth: {birth_dt}, {'male' if is_male else 'female'})")
    print("=" * 60)
    print(f"  年 Year : {chart.year_stem}{chart.year_branch}  ({chart.ten_gods['year']})")
    print(f"  月 Month: {chart.month_stem}{chart.month_branch}  ({chart.ten_gods['month']})")
    print(f"  日 Day  : {chart.day_stem}{chart.day_branch}  ({chart.ten_gods['day']})")
    print(f"  時 Hour : {chart.hour_stem}{chart.hour_branch}  ({chart.ten_gods['hour']})")
    print(f"  五行 Elements: {chart.element_count}")

    print()
    print("個人吉方 (Personal Auspicious Directions)")
    print(f"  命卦 Life Gua: {directions.gua}")
    print(f"  贵人 Nobleman: {directions.gui_ren}   驿马 Travel: {directions.yi_ma}   "
          f"桃花 Peach Blossom: {directions.tao_hua}   文昌 Scholar: {directions.wen_chang}")
    print("  個人吉凶方配24山 (8-direction chart):")
    for d, label in directions.directions.items():
        print(f"    {d}: {label}")

    print()
    print("八字流年大運圖表 (Luck cycles — NOT yet cross-checked against a real example)")
    print(f"  Direction: {'forward (顺排)' if luck.forward else 'backward (逆排)'}, "
          f"starts age {luck.start_age}")
    for age_start, age_end, ganzhi, tg in luck.pillars:
        print(f"    age {age_start}-{age_end}: {ganzhi} ({tg})")

    if years_to_check:
        print()
        print("流年太岁 (Yearly Tai Sui check)")
        for year in years_to_check:
            yb = year_branch_for(year)
            labels = check_year_branch(chart.year_branch, yb)
            print(f"    {year} ({yb}): {', '.join(labels) if labels else '(no Tai Sui interaction)'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--birth", required=True, help="YYYY-MM-DD HH:MM, e.g. '1981-10-20 16:49'")
    parser.add_argument("--male", action="store_true")
    parser.add_argument("--female", dest="male", action="store_false")
    parser.set_defaults(male=True)
    parser.add_argument("--check-years", nargs=2, type=int, metavar=("FROM", "TO"),
                         help="e.g. --check-years 2024 2030")
    args = parser.parse_args()

    birth_dt = datetime.strptime(args.birth, "%Y-%m-%d %H:%M")
    years = range(args.check_years[0], args.check_years[1] + 1) if args.check_years else None
    full_report(birth_dt, args.male, years)
