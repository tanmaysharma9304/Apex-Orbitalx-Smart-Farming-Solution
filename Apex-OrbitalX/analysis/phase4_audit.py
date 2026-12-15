"""
Phase 4 feasibility audit and EDA for the three crops in scope. NO MODEL IS FITTED.

    python analysis/phase4_audit.py            # print
    python analysis/phase4_audit.py --write    # also save JSON in data/derived/yield/phase4/

Descriptive statistics only: counts, distributions, rank correlations with exact
permutation p-values, and the error of plain averages. Standard library only;
raw files are only read.

One observation = one crop x season x agricultural year of Raichur DISTRICT.
Daily weather and monthly satellite rows are summarised to ONE value per season;
they never add observations. Crops are never mixed, and nothing is filled in.
"""

from __future__ import annotations

import argparse
import csv
import itertools
import json
import math
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yield_baseline as yb  # noqa: E402
import yield_data as yd  # noqa: E402
import yield_features as yf  # noqa: E402

RAW = os.path.join(yb.ROOT, "data", "raw")
OUT = os.path.join(yb.ROOT, "data", "derived", "yield", "phase4")
SATELLITE = os.path.join(RAW, "team-bundle", "satellite")
CROPS = (("Rice", "Kharif"), ("Wheat", "Rabi"), ("Sugarcane", None))     # the complete Phase 4 scope
NDVI_FILES = {"ndvi": ("Sindhanur_Monthly_NDVI_2015_2025(3).csv", "NDVI_mean"),
              "evi": ("Sindhanur_Monthly_EVI_2015_2025(3).csv", "EVI_mean")}
MIN_PIXEL_SHARE = 0.10          # same limit as DATA_READINESS_REPORT.md
WEATHER = ("season_rain_mm", "longest_dry_spell_days", "heat_days_tmax_ge_35", "season_tmax_mean_c", "season_tmin_mean_c")

# Same limits as the training gate in train_yield_model.py (checked by the tests).
TEST_YEARS, MIN_TRAIN_YEARS, MIN_VAL_FOLDS, MIN_USABLE_YEARS = 5, 10, 3, 20
MIN_DISTRICT_AREA_HA = yb.SMALL_AREA_HA


# ---------------------------------------------------------------- statistics (no model)

def ranks(v):
    order = sorted(v)
    return [statistics.fmean(i + 1 for i, x in enumerate(order) if x == y) for y in v]


def pearson(a, b):
    ma, mb = statistics.fmean(a), statistics.fmean(b)
    sa, sb = sum((x - ma) ** 2 for x in a), sum((y - mb) ** 2 for y in b)
    return None if sa < 1e-12 or sb < 1e-12 else sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(sa * sb)


def spearman(a, b):
    """(rank correlation, exact two-sided permutation p). n <= 9, so every ordering is checked."""
    if not 3 <= len(a) <= 9:
        raise ValueError("exact p-value needs 3 to 9 pairs")
    ra, rb = ranks(a), ranks(b)
    rho = pearson(ra, rb)
    if rho is None:
        return None, None
    centre = len(ra) * statistics.fmean(ra) * statistics.fmean(rb)
    limit = abs(sum(x * y for x, y in zip(ra, rb)) - centre) - 1e-9
    hits = total = 0
    for p in itertools.permutations(rb):
        total += 1
        hits += abs(sum(map(float.__mul__, ra, p)) - centre) >= limit
    return rho, hits / total


def needed_pairs(r):
    """Pairs needed to detect a true correlation r (5 % two-sided, 80 % power, Fisher z)."""
    return math.ceil(((1.959964 + 0.841621) / math.atanh(r)) ** 2 + 3)


def describe(years, v):
    q = statistics.quantiles(v, n=4, method="inclusive")
    med = statistics.median(v)
    mad = statistics.median(abs(x - med) for x in v)
    slopes = [(v[j] - v[i]) / (years[j] - years[i]) for i in range(len(v)) for j in range(i + 1, len(v))]
    rho, p = spearman([float(y) for y in years], v)
    return {
        "n": len(v), "mean": statistics.fmean(v), "median": med, "min": min(v), "max": max(v), "std_dev": statistics.stdev(v),
        "cv": statistics.stdev(v) / statistics.fmean(v), "q1": q[0], "q3": q[2],
        "standard_error_of_mean": statistics.stdev(v) / math.sqrt(len(v)),
        "outliers_robust_z_over_3.5": [y for y, x in zip(years, v) if mad and abs(0.6745 * (x - med) / mad) > 3.5],
        "year_trend": {"spearman": rho, "p": p, "median_slope_per_year": statistics.median(slopes)},
        "lag1_correlation": pearson(v[:-1], v[1:]),
    }


def average_errors(v):
    """Mean absolute error of plain averages: what any model would have to beat."""
    loo = [abs(x - statistics.fmean(v[:i] + v[i + 1:])) for i, x in enumerate(v)]
    past = [abs(v[i] - statistics.fmean(v[:i])) for i in range(3, len(v))]
    last = [abs(b - a) for a, b in zip(v, v[1:])]
    return {"leave_one_out_mean": statistics.fmean(loo), "mean_of_earlier_years": statistics.fmean(past),
            "earlier_years_scored": len(past), "previous_year": statistics.fmean(last)}


# ---------------------------------------------------------------- season features

def load_index(kind, folder=SATELLITE):
    """{(year, month): mean} for months with enough pixels, and the months dropped."""
    name, column = NDVI_FILES[kind]
    path = os.path.join(folder, name)
    if not os.path.exists(path):
        return {}, []
    with open(path, newline="", encoding="utf-8-sig") as fh:
        rows = [(int(r["year"]), int(r["month"]), yd.num(r[column]), yd.num(r["pixel_count"]) or 0) for r in csv.DictReader(fh)]
    full = max(r[3] for r in rows)
    good = {(y, m): v for y, m, v, px in rows if v is not None and px >= MIN_PIXEL_SHARE * full}
    return good, sorted((y, m) for y, m, *_ in rows if (y, m) not in good)


def season_months(year, season):
    (a, b) = yf.season_window(year, season.lower())
    n = (b.year - a.year) * 12 + b.month - a.month + 1
    return [(a.year + (a.month - 1 + i) // 12, (a.month - 1 + i) % 12 + 1) for i in range(n)]


def season_index(index, year, season):
    """(mean of usable months or None, usable months, months in the season)."""
    months = season_months(year, season)
    v = [index[m] for m in months if m in index]
    return (statistics.fmean(v) if v else None), len(v), len(months)


# ---------------------------------------------------------------- readiness

def readiness(n, median_area):
    """(class, reasons). The data-quality class is for series with enough years but a weak label."""
    if n == 0:
        return "INSUFFICIENT DATA", ["no yield observation at all"]
    reasons = []
    if n < MIN_USABLE_YEARS:
        reasons.append(f"{n} yearly observations; at least {MIN_USABLE_YEARS} are needed")
    folds = max(0, n - TEST_YEARS - MIN_TRAIN_YEARS)
    if folds < MIN_VAL_FOLDS:
        reasons.append(f"after {TEST_YEARS} test years, {max(0, n - TEST_YEARS)} years remain; {MIN_TRAIN_YEARS + MIN_VAL_FOLDS} are needed")
    weak = median_area < MIN_DISTRICT_AREA_HA
    if weak:
        reasons.append(f"weak label: median district area is {median_area:,.0f} ha")
    if n < MIN_USABLE_YEARS or folds < MIN_VAL_FOLDS:
        return "INSUFFICIENT DATA", reasons
    return ("DATA QUALITY ISSUES" if weak else "READY FOR TRAINING"), reasons


def audit_crop(crop, season, series, weather, indices):
    s = series.get((yd.norm(crop), yd.norm(season))) if season else None
    others = [v for (c, _), v in series.items() if c == yd.norm(crop)]
    if s is None and not others:
        cls, why = readiness(0, 0)
        return {"crop": crop, "season": season, "observations": 0, "classification": cls, "reasons": why}
    valid = s["valid"]
    years, y = [o["year"] for o in valid], [o["yield"] for o in valid]
    table = []
    for o in valid:
        wx, why = yf.season_weather(o["year"], season.lower(), weather)
        row = {"year": yb.crop_year(o["year"]), "yield_t_ha": o["yield"], "area_ha": o["area_ha"], **(wx or {"weather_missing": why})}
        for kind, (idx, _) in indices.items():
            row[f"{kind}_mean"], row[f"{kind}_months_used"], row["months_in_season"] = season_index(idx, o["year"], season)
        table.append(row)
    relations = {}
    for f in (*WEATHER, "ndvi_mean", "evi_mean", "area_ha"):
        pairs = [(t[f], t["yield_t_ha"], float(o)) for t, o in zip(table, years) if t.get(f) is not None]
        if len(pairs) < 5:
            relations[f] = {"n": len(pairs), "note": "too few pairs"}
            continue
        x, v, yr = map(list, zip(*pairs))
        rho, p = spearman(x, v)
        relations[f] = {"n": len(pairs), "spearman_with_yield": rho, "p_exact": p, "spearman_with_year": spearman(x, yr)[0]}
    area = statistics.median(o["area_ha"] for o in valid)
    cls, why = readiness(len(valid), area)
    tested = [r["p_exact"] for r in relations.values() if r.get("p_exact") is not None]
    return {"crop": crop, "season": season, "unit": yb.UNITS[s["unit"]], "observations": len(valid),
            "excluded": {yb.crop_year(k): v for k, v in s["excluded"].items()}, "area_ha": [min(o["area_ha"] for o in valid), area, max(o["area_ha"] for o in valid)],
            "other_seasons": {v["season"]: len(v["valid"]) for v in others if v is not s},
            "distribution": describe(years, y), "average_errors_t_ha": average_errors(y), "rows": table, "feature_relations": relations,
            "relations_tested": len(tested), "smallest_p": min(tested, default=None), "p_limit_for_many_tests": 0.05 / len(tested) if tested else None,
            "classification": cls, "reasons": why}


def audit():
    series, weather = yb.load(), yf.load_weather(RAW)
    indices = {k: load_index(k) for k in NDVI_FILES}
    return {"scope": yb.LABEL, "note": "Descriptive audit. No model was fitted.",
            "crops": [audit_crop(c, s, series, weather, indices) for c, s in CROPS],
            "satellite_months_not_usable": {k: [f"{y}-{m:02d}" for y, m in bad] for k, (_, bad) in indices.items()},
            "supporting_rows": {"daily_rain_days": len(weather["rain"]), "satellite_months": {k: len(g) for k, (g, _) in indices.items()}},
            "pairs_needed_to_detect": {str(r): needed_pairs(r) for r in (0.4, 0.5, 0.6, 0.7, 0.8)}}


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Phase 4 feasibility audit (no model is fitted).")
    ap.add_argument("--write", action="store_true", help=f"save JSON in {os.path.relpath(OUT, yb.ROOT)}")
    a = ap.parse_args(argv)
    r = audit()
    text = json.dumps(r, indent=1, ensure_ascii=False)
    if a.write:
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, "phase4_audit.json"), "w", encoding="utf-8") as fh:
            fh.write(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
