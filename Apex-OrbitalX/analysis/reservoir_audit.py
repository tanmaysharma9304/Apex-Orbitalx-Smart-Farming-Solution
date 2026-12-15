"""
Quality of the daily canal withdrawals at Tungabhadra Dam. NO MODEL IS FITTED.

    python analysis/reservoir_audit.py            # print
    python analysis/reservoir_audit.py --write    # also save JSON in data/derived/yield/phase4/

Input: data/raw/reservoirs/ (git-ignored; see its SOURCES.md). "Canal withdrawal" is the total of
ALL canals of the dam, not the Left Bank Canal alone. Yields are never read here.

Bad days are flagged and left out of averages. They are never corrected, and missing days are
never filled in. Standard library only.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOURCE = os.path.join(ROOT, "data", "raw", "reservoirs", "krishna_tungabhadra_daily.csv")
OUT = os.path.join(ROOT, "data", "derived", "yield", "phase4")
DAM = "Tungabhadra Dam"
COLUMNS = {"canal": "Canal Withdrawal (Cusecs)", "inflow": "Inflow (Cusecs)", "river": "Outflow to River (Cusecs)", "storage": "Gross Capacity (TMC)"}
TMC_PER_CUSEC_DAY = 86400 / 1e9         # 1 TMC = 10^9 cubic feet
WINDOW = ((7, 1), (10, 31))             # main canal season for Kharif paddy; June has almost no release
MAX_CUSECS = 20000                      # judgement: undisturbed seasons stay near 11,500
MAX_IMBALANCE_TMC = 1.0                 # judgement: 90 % of days close within about 0.25
MIN_DAYS = 0.90
OPEN_CUSECS = 3000                      # "canals open": sustained irrigation releases are far above this


def number(s):
    s = (s or "").replace(",", "").strip()
    return float(s) if s not in ("", "NA", "-") else None


def load(path=SOURCE, dam=DAM):
    out = {}
    with open(path, newline="", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            if r["Reservoir Name"] != dam:
                continue
            day = dt.datetime.strptime(r["Monitoring Date"][:10], "%d-%m-%Y").date()
            if day in out:
                raise ValueError(f"two rows for {day}")
            out[day] = {k: number(r[c]) for k, c in COLUMNS.items()}
    return out


def imbalance(days, day):
    """Change in storage minus (inflow - river - canals), in TMC. None if a value is missing."""
    a, b = days.get(day - dt.timedelta(1)), days.get(day)
    if not a or not b or a["storage"] is None or None in b.values():
        return None
    return b["storage"] - a["storage"] - (b["inflow"] - b["river"] - b["canal"]) * TMC_PER_CUSEC_DAY


def problem(days, day):
    """Why the canal value of a day cannot be used, or ''."""
    v = days.get(day)
    if not v or v["canal"] is None:
        return "missing"
    if v["canal"] > MAX_CUSECS:
        return "impossibly high"
    # Whole cusecs are normal. A decimal below 100 is a value typed in thousands of cusecs.
    if any(v[k] is not None and 0 < v[k] < 100 and v[k] != int(v[k]) for k in ("canal", "river")):
        return "wrong unit (thousands)"
    e = imbalance(days, day)
    return "water balance does not close" if e is not None and abs(e) > MAX_IMBALANCE_TMC else ""


def season(days, year):
    first, last = dt.date(year, *WINDOW[0]), dt.date(year, *WINDOW[1])
    window = [first + dt.timedelta(i) for i in range((last - first).days + 1)]
    why = {d: problem(days, d) for d in window}
    good = [d for d in window if not why[d]]
    counts = {w: sum(x == w for x in why.values()) for w in sorted(set(why.values()) - {""})}
    usable = len(good) >= MIN_DAYS * len(window)
    opened = next((d for d in window if not why[d] and days[d]["canal"] >= OPEN_CUSECS), None)
    return {"days_in_window": len(window), "good_days": len(good), "problems": counts, "usable": usable,
            "mean_cusecs": round(statistics.fmean(days[d]["canal"] for d in good)) if usable else None,
            "first_day_over_3000_cusecs": str(opened) if usable and opened else None}


def water_year(days, year):
    """Plain June-May totals in TMC over the recorded days, to compare with published totals."""
    d = [v for k, v in days.items() if dt.date(year, 6, 1) <= k <= dt.date(year + 1, 5, 31)]
    return {"recorded_days": len(d), **{k: round(sum(v[k] or 0 for v in d) * TMC_PER_CUSEC_DAY, 1) for k in ("inflow", "canal")}}


def audit(path=SOURCE):
    days = load(path)
    errors = sorted(abs(e) for e in (imbalance(days, d) for d in days) if e is not None)
    seasons = {y: season(days, y) for y in range(min(days).year, max(days).year + 1)}
    ok = [y for y, s in seasons.items() if s["usable"]]
    return {"dam": DAM, "note": "Total of all canals of the dam. No yield was read and no model was fitted.",
            "first_day": str(min(days)), "last_day": str(max(days)), "days": len(days),
            "water_balance": {"days_checked": len(errors), "median_error_tmc": round(statistics.median(errors), 3),
                              "error_90_percent_tmc": round(errors[int(0.9 * len(errors))], 3)},
            "seasons": seasons, "usable_seasons": ok,
            "usable_2006_2013": [y for y in ok if y <= 2013], "usable_2014_2022": [y for y in ok if 2014 <= y <= 2022],
            "water_years": {y: water_year(days, y) for y in range(2022, 2025)}}


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Canal withdrawal audit (no model is fitted).")
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args(argv)
    if not os.path.exists(SOURCE):
        print("No reservoir file. See docs/PHASE4_FEASIBILITY_REPORT.md, section 9.11.")
        return 1
    text = json.dumps(audit(), indent=1)
    if a.write:
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, "reservoir_audit.json"), "w", encoding="utf-8") as fh:
            fh.write(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
