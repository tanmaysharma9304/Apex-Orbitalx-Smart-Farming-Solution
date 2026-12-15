"""
Availability and quality of crop yields in the districts around Raichur. NO MODEL IS FITTED.

    python analysis/neighbour_audit.py            # print a summary
    python analysis/neighbour_audit.py --write    # also save JSON in data/derived/yield/phase4/

Input: data/raw/neighbour-districts/ (git-ignored; see its SOURCES.md). It is kept apart from
data/raw/crop-yield/, so the farmer baseline and the trainer never read it.

Rules: every row keeps its own district name. A neighbour is never reported as Raichur or
Sindhanur. Crops and seasons are never mixed. Suspect rows are flagged, never changed or filled.
Standard library only.
"""

from __future__ import annotations

import argparse
import collections
import csv
import itertools
import json
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import phase4_audit as p4  # noqa: E402
import yield_baseline as yb  # noqa: E402

FOLDER = os.path.join(yb.ROOT, "data", "raw", "neighbour-districts")
DES, UPAG = "karnataka_des_3crops.csv", "karnataka_upag_3crops.csv"
HOME = "Raichur"
NEIGHBOURS = ("Koppal", "Ballari", "Yadgir", "Kalaburagi", "Vijayapura", "Bagalkote", "Vijayanagara")
SERIES = (("Rice", "Kharif"), ("Wheat", "Rabi"), ("Sugarcane", "Whole Year"))
SMALL_AREA_HA = yb.SMALL_AREA_HA
SUSPECT_RAIN_YEARS = (2002, 2003)       # flagged in the Sindhanur rainfall; not checked for other districts
RAICHUR_PADDY_FROM = 2014                # first Raichur paddy year used by this project
# First year of the present district. Earlier rows describe a LARGER area under the same name,
# so they are kept as a separate unit and never joined to the later series.
PRESENT_BOUNDARY_FROM = {"Raichur": 1998, "Kalaburagi": 2010, "Ballari": 2022}
OLD_AREA_INCLUDED = {"Raichur": "Koppal", "Kalaburagi": "Yadgir", "Ballari": "Vijayanagara"}
# Two equal yields among about 27 districts happen by chance; three or more point to one value used for several.
SHARED_BY = 3


def unit(district, year):
    """District name, with the older and larger area named separately."""
    if year < PRESENT_BOUNDARY_FROM.get(district, 0):
        return f"{district} (undivided, with {OLD_AREA_INCLUDED[district]})"
    return district


def load(path, upag=False):
    """{(crop, season, district, first year): {area, production, yield}} in ha, t, t/ha."""
    out = {}
    with open(path, newline="", encoding="utf-8-sig") as fh:
        for r in csv.DictReader(fh):
            if r["state_name"] != "Karnataka":
                raise ValueError("row from another state")
            if not upag and (r["area_unit"], r["production_unit"], r["yield_unit"]) != ("Hectare", "Tonnes", "Tonnes/Hectare"):
                raise ValueError(f"unexpected units in row {r['id']}")
            if r["season"] == "Total":          # a sum of the other seasons, not an observation
                continue
            # UPAG files sugarcane under "Kharif", DES under "Whole Year": the same annual crop.
            season = "Whole Year" if r["crop_name"] == "Sugarcane" else r["season"]
            key = (r["crop_name"], season, r["district_name"], int(r["year"][:4]))
            if key in out:
                raise ValueError(f"duplicate observation {key}")
            a, p, y = (float(r[k]) if r[k] else None for k in ("area", "production", "yield"))
            out[key] = {"area": a, "production": p, "yield": y / 1000 if upag and y is not None else y}
    return out


def flags(data, crop, season):
    """{(district, year): [reasons]}. Shared yields are looked for in all Karnataka districts."""
    rows = {(d, y): v for (c, s, d, y), v in data.items() if (c, s) == (crop, season)}
    digits = 2 if crop == "Sugarcane" else 3
    same = collections.Counter((y, round(v["yield"], digits)) for (_, y), v in rows.items() if v["yield"])
    out = {}
    for (d, y), v in rows.items():
        why = []
        if not v["area"] or not v["production"] or not v["yield"]:
            why.append("missing or zero")
        else:
            if abs(v["production"] / v["area"] - v["yield"]) > max(0.006, 0.01 * v["yield"]):
                why.append("yield is not production / area")
            if v["area"] < SMALL_AREA_HA:
                why.append("small area")
            if same[y, round(v["yield"], digits)] >= SHARED_BY:
                why.append("same yield in 3 or more districts")
        out[d, y] = why
    return out


def changes(series):
    """Change from the previous year, so that a shared long-term trend does not look like similarity."""
    return {y: series[y] - series[y - 1] for y in series if y - 1 in series}


def correlation(a, b, least=8):
    years = sorted(set(a) & set(b))
    return (round(p4.pearson([a[y] for y in years], [b[y] for y in years]), 2) if len(years) >= least else None), len(years)


def effective_districts(k, r):
    """k districts whose yearly values correlate by r carry about this many independent values."""
    return k / (1 + (k - 1) * max(r, 0.0))


def same_numbers(a, b):
    """(shared rows, rows whose area or production differ by more than 1)."""
    common = a.keys() & b.keys()
    return len(common), sum(abs(a[k]["area"] - b[k]["area"]) > 1 or abs(a[k]["production"] - b[k]["production"]) > 1 for k in common)


def check_home(data, series):
    """Compare the portal copy with the project's own Raichur files."""
    out = {}
    for (crop, season), s in series.items():
        if s["crop"] not in {c for c, _ in SERIES}:
            continue
        for o in s["valid"]:
            v = data.get((s["crop"], s["season"], HOME, o["year"]))
            n = out.setdefault(f"{crop} {season}", {"own_years": 0, "found": 0, "equal": 0})
            n["own_years"] += 1
            if v:
                n["found"] += 1
                n["equal"] += abs(v["area"] - o["area_ha"]) <= 1 and abs(v["production"] / v["area"] - o["yield"]) <= 0.002
    return out


def audit_series(data, crop, season):
    marks, districts, clean, units = flags(data, crop, season), {}, {}, collections.defaultdict(dict)
    for (c, s, d, y), v in sorted(data.items(), key=lambda kv: kv[0][3]):
        if (c, s) == (crop, season) and d in (HOME, *NEIGHBOURS):
            units[unit(d, y)][y] = (v, marks[d, y])
    for d, marked in sorted(units.items()):
        rows = {y: v for y, (v, _) in marked.items()}
        ys = [v["yield"] for v in rows.values()]
        clean[d] = {y: v["yield"] for y, v in rows.items() if not marked[y][1]}
        why = collections.Counter(r for y in rows for r in marked[y][1])
        areas = [v["area"] for v in rows.values()]
        districts[d] = {"years": len(rows), "first": yb.crop_year(min(rows)), "last": yb.crop_year(max(rows)),
                        "gaps": [yb.crop_year(y) for y in range(min(rows), max(rows)) if y not in rows],
                        "median_area_ha": statistics.median(areas), "min_area_ha": min(areas), "max_area_ha": max(areas),
                        "yield_mean": round(statistics.fmean(ys), 2), "yield_min": min(ys), "yield_max": max(ys),
                        "median_area_2014_2017_and_2018_2022": [statistics.median([v["area"] for y, v in rows.items() if lo <= y <= hi] or [0]) for lo, hi in ((2014, 2017), (2018, 2022))],
                        "flags": dict(why), "rows_without_flag": len(clean[d])}
    # Only districts with a real series can be compared. Raichur is reported, never pooled.
    used = [d for d in clean if not d.startswith(HOME) and len(clean[d]) >= 10]
    delta = {d: changes(clean[d]) for d in used}
    pairs = {f"{a} / {b}": correlation(delta[a], delta[b]) for a, b in itertools.combinations(used, 2)}
    known = [r for r, _ in pairs.values() if r is not None]
    mean_r = statistics.fmean(known) if known else None
    home = {y: v["yield"] for y, (v, why) in units[HOME].items() if "missing or zero" not in why}
    against = {}
    for d in used:
        both = sorted(set(home) & set(clean[d]))
        if len(both) < 5:
            continue
        r, n = correlation(home, clean[d], 5)
        rc, nc = correlation(changes(home), delta[d], 5)
        against[d] = {"shared_years": n, "mean_difference": round(statistics.fmean(clean[d][y] - home[y] for y in both), 2),
                      "mean_absolute_difference": round(statistics.fmean(abs(clean[d][y] - home[y]) for y in both), 2),
                      "correlation": r, "correlation_of_yearly_change": rc, "changes_compared": nc}
    years = sorted({y for d in used for y in clean[d]})
    rows = sum(len(clean[d]) for d in used)
    early = [(d, y) for d in used for y in clean[d] if y < RAICHUR_PADDY_FROM]
    k = rows / len(years) if years else 0
    every = [v["yield"] for (c, s, _, _), v in data.items() if (c, s) == (crop, season) and v["yield"]]
    whole = sum(min(abs(y - round(y)), abs(y / 0.95 - round(y / 0.95))) < 0.006 for y in every) if crop == "Sugarcane" else None
    return {"crop": crop, "season": season, "all_karnataka": {"rows": len(every), "shared_by_3_or_more": sum("same yield in 3 or more districts" in w for w in marks.values()),
            "whole_tonne_or_whole_tonne_x_0.95": whole}, "districts": districts, "comparable_districts": used,
            "district_years_without_flag": rows, "distinct_years": len(years),
            "distinct_years_without_2002_2003": sum(y not in SUSPECT_RAIN_YEARS for y in years),
            "before_2014": {"district_years": len(early), "distinct_years_without_2002_2003": len({y for _, y in early if y not in SUSPECT_RAIN_YEARS})},
            "yearly_change_correlation": pairs, "mean_yearly_change_correlation": None if mean_r is None else round(mean_r, 2),
            "effective_observations_about": None if mean_r is None else round(len(years) * effective_districts(k, mean_r)),
            "compared_with_raichur": against}


def audit(folder=FOLDER):
    des, upag = load(os.path.join(folder, DES)), load(os.path.join(folder, UPAG), upag=True)
    shared, differ = same_numbers(des, upag)
    return {"note": "Descriptive audit of DISTRICT yields. No model was fitted. Nothing here describes Sindhanur.",
            "raichur_check": check_home(des, yb.load()), "two_portal_copies": {"shared_rows": shared, "different": differ},
            "series": [audit_series(des, c, s) for c, s in SERIES]}


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Neighbouring-district yield audit (no model is fitted).")
    ap.add_argument("--write", action="store_true", help=f"save JSON in {os.path.relpath(p4.OUT, yb.ROOT)}")
    a = ap.parse_args(argv)
    if not os.path.exists(os.path.join(FOLDER, DES)):
        print("No neighbouring-district files. See docs/PHASE4_FEASIBILITY_REPORT.md, section 9.")
        return 1
    text = json.dumps(audit(), indent=1, ensure_ascii=False)
    if a.write:
        os.makedirs(p4.OUT, exist_ok=True)
        with open(os.path.join(p4.OUT, "neighbour_audit.json"), "w", encoding="utf-8") as fh:
            fh.write(text)
    print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
