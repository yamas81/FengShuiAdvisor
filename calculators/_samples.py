"""Private test charts used by the calculators' self-tests.

Real people's birth data must never be in git (owner rule 2026-12-05). The values live in
data/private/samples.json (gitignored), e.g. {"A": "YYYY-MM-DDTHH:MM", ...}; the labels (樣本A, …)
match the ones used in the docs. Loaded on first use, so importing this module never fails.
"""
import json
from datetime import datetime
from pathlib import Path

_PATH = Path(__file__).resolve().parents[1] / "data" / "private" / "samples.json"


class _Samples(dict):
    def __missing__(self, key):
        if not _PATH.exists():
            raise KeyError(f"sample {key!r}: create {_PATH} (gitignored) with the private test birth data")
        for k, v in json.loads(_PATH.read_text(encoding="utf-8")).items():
            dict.__setitem__(self, k, datetime.fromisoformat(v))
        return dict.__getitem__(self, key)


SAMPLE_BIRTHS = _Samples()
