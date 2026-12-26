"""Turn a private 通勝 吉日課 transcription (data/private/tongshu_YYYY/jike_YYYY.txt) into SQL for D1.

The transcription stays in data/private (gitignored); this script writes the SQL next to it, also private:
    python pipeline/load_jike.py data/private/tongshu_2027/jike_2027.txt 2027
    cd worker && npx wrangler d1 execute fengshui-advisor-db --remote --file=../data/private/tongshu_2027/jike_2027.sql
Check the transcription first with the validator described in the handover (日柱 / 農曆 / weekday per line).
Re-running replaces that year's rows.
"""
import re
import sys
from pathlib import Path

PURPOSE = {"安床": "安床", "入宅": "移徙", "開市": "开市", "招牌": "挂匾"}
LINE = re.compile(r"^(\d{4})/(\d+)/(\d+) \S+ \S\S \S (\S+) (\S)(?: (\S+))?$")


def main(src: str, year: str) -> None:
    out = [f"DELETE FROM jike_days WHERE year = {int(year)};", f"DELETE FROM jike_months WHERE year = {int(year)};"]
    purpose = zuo = None
    n = 0
    for raw in Path(src).read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("@"):
            p, zuo = line[1:].split()[:2]
            purpose = PURPOSE[p]
            continue
        if line.startswith("!"):
            month, note = line[1:].split(maxsplit=1)
            out.append(f"INSERT INTO jike_months VALUES ({int(year)}, '{purpose}', '{zuo}', '{month}', '{note}');")
            continue
        m = LINE.match(line)
        if not m:
            raise SystemExit(f"cannot parse: {line}")
        y, mo, d, hours, grade, note = m.groups()
        out.append(
            f"INSERT INTO jike_days VALUES ({int(year)}, '{purpose}', '{zuo}', '{y}-{int(mo):02d}-{int(d):02d}', '{hours}', '{grade}', '{note or ''}');"
        )
        n += 1
    dst = Path(src).with_suffix(".sql")
    dst.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"{n} days -> {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
