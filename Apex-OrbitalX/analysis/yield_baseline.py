"""
Historical-average yield baseline (plain arithmetic, standard library only).

    python analysis/yield_baseline.py                                   # table of all series
    python analysis/yield_baseline.py --crop Rice --season Kharif --area 2.5 --area-unit acres
    python analysis/yield_baseline.py --write                           # also save JSON + CSV

For every crop x season in the team's prepared Raichur DISTRICT file it reports
the mean, median, minimum, maximum, sample standard deviation and number of
valid years. Yield of a year = production / area of that year, and every year
counts equally.

NOT machine learning and NOT a forecast. Nothing is fitted, and there is no
adjustment for weather, soil, irrigation, variety or trend. Missing years stay
missing. Nothing describes Sindhanur or one farm.

UNITS. Tonnes give t/ha, bales give bales/ha. They are never converted or mixed.

An invalid year is excluded and listed with its reason. A production estimate
is refused below MIN_YEARS_FOR_ESTIMATE valid years.

Exit codes: 0 done, 1 no usable data, 2 request refused, 4 synthetic input refused.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import des_report  # noqa: E402
import yield_data as yd  # noqa: E402

ROOT = os.path.dirname(HERE)
DEFAULT_FILE = os.path.join(ROOT, "data", "raw", "crop-yield", "raichur_crop_production_long.csv")
WHEAT_FILE = os.path.join(ROOT, "data", "raw", "crop-yield", "Wheat.xls")       # portal report: an HTML table named .xls
DEFAULT_FILES = (DEFAULT_FILE, WHEAT_FILE)
DEFAULT_OUT = os.path.join(ROOT, "data", "derived", "yield", "baseline")

LABEL = "Raichur district historical proxy — not Sindhanur-specific"
METHOD = ("Historical average (arithmetic mean of past district yields). Not a machine-learning prediction "
          "and not a forecast. No adjustment for weather, soil, irrigation, variety or trend.")
UNITS = {"tonnes": "tonnes/hectare", "bales": "bales/hectare"}
HECTARES_PER = {"hectares": 1.0, "acres": 0.404685642}        # same factor as backend/crop_yield.py

# Judgement limits, not statistics: below them the numbers describe too little to lean on.
MIN_YEARS_FOR_ESTIMATE = 3      # one or two years show no usable spread
FEW_YEARS = 10
SMALL_AREA_HA = 1000.0          # median district area of the crop

RICE_NOTE = ("The source reports 'Rice' and does not say whether that is milled rice or paddy. Official rice figures are "
             "normally milled rice, which weighs less than harvested paddy. Do not read this as a paddy weight.")
COTTON_NOTE = ("The source reports cotton lint in bales and does not state the weight of a bale. This is lint, not the seed "
               "cotton (kapas) a farmer sells, and it is not converted to tonnes.")


class BaselineError(ValueError):
    """The data or the request cannot give an honest answer."""


# ---------------------------------------------------------------- reading

def _check(r):
    """(yield in the stated unit, None) or (None, reason for exclusion)."""
    if r["area"] is None or r["production"] is None:
        return None, "missing area or production"
    if r["area"] <= 0 or r["production"] < 0:
        return None, "zero/negative area or negative production"
    if r["production"] == 0:
        return None, "zero production (crop failure or missing report: check the source)"
    y = r["production"] / r["area"]
    rep = r["reported"]
    if rep is not None and abs(rep - y) > max(yd.YIELD_ROUNDING, yd.YIELD_TOLERANCE * abs(rep)):
        return None, "reported yield does not match production/area"
    low, high = yd.PLAUSIBLE_YIELD_KG_HA
    if r["unit"] == "tonnes" and not low <= y * 1000 <= high:
        return None, "yield outside sanity bounds (unit error?)"
    return y, None


def _rows(path):
    """[(place in the file, row)] of one prepared CSV or one portal report (.xls)."""
    name = os.path.basename(path)
    if name.lower().endswith(".xls"):
        try:
            return [(f"{name}, entry {i}", r) for i, r in enumerate(des_report.read(path), start=1)]
        except (des_report.ReportError, UnicodeDecodeError) as e:
            raise BaselineError(f"{name}: {e}") from e
    with open(path, newline="", encoding="utf-8-sig") as fh:
        reader = csv.DictReader(fh)
        if yd.detect_layout(reader.fieldnames or []) != "PREPARED":
            raise BaselineError(f"{name}: not the prepared crop file: unexpected columns")
        return [(f"{name}, line {i}", r) for i, r in enumerate(reader, start=2)]


def _paths(path):
    """None -> the default files that exist. One path or several are taken as given."""
    if path is None:
        return [p for p in DEFAULT_FILES if os.path.exists(p)] or [DEFAULT_FILE]
    return [path] if isinstance(path, (str, os.PathLike)) else list(path)


def load(path=None):
    """Read the crop files (read-only) -> {(crop, season): series}. The same crop, season
    and year in two files counts once if identical, and is excluded if it conflicts."""
    rows = [x for p in _paths(path) for x in _rows(p)]
    groups, labels, span = {}, {}, set()
    for line, r in rows:
        r = {k: (v or "").strip() for k, v in r.items() if k}
        if yd.norm(r["state"]) != yd.STATE or yd.norm(r["district"]) != yd.DISTRICT or r["taluk"]:
            continue        # only Raichur district totals
        year, unit = yd._year(r["agricultural_year"]), r["production_unit"].lower()
        if not r["crop"] or not r["season"] or year is None:
            raise BaselineError(f"{line}: crop, season or agricultural year is missing or unreadable")
        if unit not in UNITS or yd.PREPARED_UNITS[unit] != r["yield_unit"].lower():
            raise BaselineError(f"{line}: production unit '{unit}' and yield unit '{r['yield_unit']}' are missing, "
                                "unknown or do not belong together")
        key = (yd.norm(r["crop"]), yd.norm(r["season"]))
        labels.setdefault(key, (r["crop"], r["season"]))
        span.add(year)
        groups.setdefault(key, {}).setdefault(year, []).append(
            {"area": yd.num(r["area_hectares"]), "production": yd.num(r["production_value"]),
             "reported": yd.num(r["reported_yield"]), "unit": unit})
    if not groups:
        raise BaselineError("no Raichur district rows found")

    out = {}
    for key, years in sorted(groups.items()):
        units = {r["unit"] for recs in years.values() for r in recs}
        if len(units) != 1:
            raise BaselineError(f"{labels[key]}: tonnes and bales are mixed in one series")
        valid, excluded = [], {}
        for year, recs in sorted(years.items()):
            if any(r != recs[0] for r in recs[1:]):
                excluded[year] = "conflicting duplicate values"
                continue
            y, why = _check(recs[0])        # identical duplicates count once
            if why:
                excluded[year] = why
            else:
                valid.append({"year": year, "yield": y, "area_ha": recs[0]["area"]})
        out[key] = {"crop": labels[key][0], "season": labels[key][1], "unit": units.pop(), "valid": valid,
                    "excluded": excluded, "missing": sorted(set(range(min(span), max(span) + 1)) - set(years))}
    return out


# ---------------------------------------------------------------- statistics

def crop_year(y):
    return f"{y}-{(y + 1) % 100:02d}"


def describe(s):
    """Statistics of one series. Nothing is imputed: n is the number of real observations."""
    v = [o["yield"] for o in s["valid"]]
    n = len(v)
    areas = [o["area_ha"] for o in s["valid"]]
    rep = {
        "label": LABEL, "method": METHOD, "crop": s["crop"], "season": s["season"],
        "yield_unit": UNITS[s["unit"]], "production_unit": s["unit"], "n_years": n,
        "years_used": [crop_year(o["year"]) for o in s["valid"]],
        "years_without_data": [crop_year(y) for y in s["missing"]],
        "years_excluded": {crop_year(y): why for y, why in s["excluded"].items()},
        "mean": statistics.fmean(v) if n else None, "median": statistics.median(v) if n else None,
        "min": min(v) if n else None, "max": max(v) if n else None,
        "std_dev": statistics.stdev(v) if n > 1 else None,      # sample (n - 1); undefined for one year
        "median_area_ha": statistics.median(areas) if n else None,
    }
    rep["uncertainty"] = uncertainty(rep)
    return rep


def uncertainty(r):
    n, notes = r["n_years"], []
    if n == 0:
        return ["No valid historical observation."]
    notes.append(f"Based on {n} historical observation{'s' if n > 1 else ''} ({r['years_used'][0]} to {r['years_used'][-1]})."
                 if n > 1 else f"Based on 1 historical observation ({r['years_used'][0]}).")
    if n == 1:
        notes.append("One year has no spread, so the year-to-year variation is unknown.")
    else:
        notes.append(f"Past district yields ranged from {r['min']:.2f} to {r['max']:.2f} {r['yield_unit']} "
                     f"(standard deviation {r['std_dev']:.2f}). This is past variation, not a confidence interval: "
                     "a future year can fall outside it.")
    if n < MIN_YEARS_FOR_ESTIMATE:
        notes.append(f"Fewer than {MIN_YEARS_FOR_ESTIMATE} years: no production estimate is given.")
    elif n < FEW_YEARS:
        notes.append(f"Fewer than {FEW_YEARS} years: the average itself is uncertain.")
    if r["median_area_ha"] < SMALL_AREA_HA:
        notes.append(f"Small crop in the district (median {r['median_area_ha']:,.0f} ha): a few farms can move the average.")
    if r["years_without_data"] or r["years_excluded"]:
        notes.append(f"{len(r['years_without_data'])} year(s) without data and {len(r['years_excluded'])} excluded; none was filled in.")
    notes.append("One farm varies more than a district average. Actual yield depends on water, soil, variety, "
                 "management, pests and weather, none of which is used here.")
    if yd.norm(r["crop"]) == "rice":
        notes.append(RICE_NOTE)
    if r["production_unit"] == "bales":
        notes.append(COTTON_NOTE)
    return notes


def summary(path=None):
    return [describe(s) for s in load(path).values()]


# ---------------------------------------------------------------- production for the farmer's land

def to_hectares(area, unit):
    if unit not in HECTARES_PER:
        raise BaselineError(f"unknown area unit '{unit}': use {' or '.join(HECTARES_PER)}")
    if isinstance(area, bool) or not isinstance(area, (int, float)) or not math.isfinite(area) or area <= 0:
        raise BaselineError("land area must be a number greater than 0")
    return area * HECTARES_PER[unit]


def estimate(crop, season, area, area_unit="hectares", path=None):
    """Land area x historical yields. Raises BaselineError instead of guessing."""
    hectares = to_hectares(area, area_unit)
    if yd.norm(crop) == "paddy":
        raise BaselineError("no series is called 'Paddy'. " + RICE_NOTE + " Ask for 'Rice' if that is what you want.")
    series = load(path)
    key = (yd.norm(crop), yd.norm(season))
    if key not in series:
        known = "; ".join(f"{s['crop']} {s['season']}" for s in series.values())
        raise BaselineError(f"no historical data for {crop} {season}. Available: {known}")
    r = describe(series[key])
    if r["n_years"] < MIN_YEARS_FOR_ESTIMATE:
        raise BaselineError(f"{r['crop']} {r['season']} has only {r['n_years']} valid year(s); "
                            f"at least {MIN_YEARS_FOR_ESTIMATE} are needed for an estimate")
    return {
        "label": LABEL, "method": METHOD, "crop": r["crop"], "season": r["season"],
        "land_area": area, "land_area_unit": area_unit, "land_area_ha": hectares,
        "production_unit": r["production_unit"],
        "production_at_mean_yield": hectares * r["mean"], "production_at_median_yield": hectares * r["median"],
        "production_at_lowest_past_yield": hectares * r["min"], "production_at_highest_past_yield": hectares * r["max"],
        "n_years": r["n_years"], "yield_statistics": r, "uncertainty": r["uncertainty"],
    }


# ---------------------------------------------------------------- output

def write(reports, source=None, out=DEFAULT_OUT):
    """Save derived tables. Refuses the raw folder."""
    raw = os.path.normcase(os.path.realpath(os.path.join(ROOT, "data", "raw")))
    target = os.path.normcase(os.path.realpath(out))
    if target == raw or target.startswith(raw + os.sep):
        raise BaselineError("derived results must not be written into data/raw")
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "historical_yield_baseline.json"), "w", encoding="utf-8") as fh:
        json.dump({"label": LABEL, "method": METHOD,
                   "sources": [{"file": os.path.basename(p), "sha256": yd.sha256(p)} for p in _paths(source)],
                   "series": reports}, fh, indent=1, ensure_ascii=False)
    cols = ("crop", "season", "yield_unit", "n_years", "mean", "median", "min", "max", "std_dev", "median_area_ha")
    with open(os.path.join(out, "historical_yield_baseline.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow([*cols, "label"])
        w.writerows([["" if r[c] is None else r[c] for c in cols] + [LABEL] for r in reports])


def _f(x):
    return "-" if x is None else f"{x:.2f}"


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Historical-average yield baseline for Raichur district (not ML).")
    ap.add_argument("--file", action="append", help="crop file; repeat for several (default: the known files in data/raw/crop-yield)")
    ap.add_argument("--crop")
    ap.add_argument("--season")
    ap.add_argument("--area", type=float, help="land area")
    ap.add_argument("--area-unit", choices=list(HECTARES_PER), default="hectares")
    ap.add_argument("--write", action="store_true", help="save JSON + CSV")
    ap.add_argument("--out", default=DEFAULT_OUT)
    a = ap.parse_args(argv)
    wants_estimate = any(x is not None for x in (a.crop, a.season, a.area))
    if wants_estimate and any(x is None for x in (a.crop, a.season, a.area)):
        ap.error("an estimate needs --crop, --season and --area together")
    if any(yd.is_synthetic_name(p) for p in a.file or ()):
        print("REFUSED: synthetic or test file. The baseline uses real observations only.")
        return 4
    try:
        reports = summary(a.file)
        if a.write:
            write(reports, a.file, a.out)
    except (OSError, BaselineError) as e:
        print(f"NO DATA: {e}")
        return 1
    print(f"{LABEL}\n{METHOD}\n")
    if not wants_estimate:
        print(f"{'Crop':22}{'Season':9}{'Years':>5}{'Mean':>8}{'Median':>8}{'Min':>8}{'Max':>8}{'SD':>8}  Unit")
        for r in reports:
            print(f"{r['crop']:22}{r['season']:9}{r['n_years']:5}" + "".join(f"{_f(r[k]):>8}" for k in ("mean", "median", "min", "max", "std_dev"))
                  + f"  {r['yield_unit']}")
        return 0
    try:
        e = estimate(a.crop, a.season, a.area, a.area_unit, a.file)
    except BaselineError as err:
        print(f"NO ESTIMATE: {err}")
        return 2
    u = e["production_unit"]
    print(f"{e['crop']} {e['season']}, {a.area:g} {a.area_unit} ({e['land_area_ha']:.2f} ha), {e['n_years']} historical years")
    print(f"  at the mean yield:    {e['production_at_mean_yield']:.2f} {u}")
    print(f"  at the median yield:  {e['production_at_median_yield']:.2f} {u}")
    print(f"  at past extremes:     {e['production_at_lowest_past_yield']:.2f} to {e['production_at_highest_past_yield']:.2f} {u}")
    for n in e["uncertainty"]:
        print(f"  - {n}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
