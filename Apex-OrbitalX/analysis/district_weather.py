"""
Rainfall and temperature for Raichur and the neighbouring paddy districts. NO MODEL IS FITTED.

    python analysis/district_weather.py download [first year] [last year]   # IMD files -> local cells
    python analysis/district_weather.py build                               # cells -> district days and seasons
    python analysis/district_weather.py check                               # quality checks, printed as JSON

The same rule is used for every district: a district's daily value is the mean of the IMD grid
cells that touch it, weighted by the area each cell shares with the district. If any of these
cells is missing on a day, the day is missing. Nothing is filled in.

Season values use the definitions in yield_features.py. Yields are never read here, so no choice
in this file can be influenced by them. Standard library only; TLS verification is always on.

Input   data/raw/district-boundaries/ (geoBoundaries 2021, see its SOURCES.md) and IMD, Pune
Cells   data/raw/imd-district-window/{rain,tmax,tmin}_<year>.csv  (git-ignored, exact IMD values)
Output  data/derived/weather/districts/  (git-ignored)
"""

from __future__ import annotations

import calendar
import csv
import datetime
import hashlib
import json
import math
import os
import statistics
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import imd_rainfall as rf  # noqa: E402
import imd_temperature as tp  # noqa: E402
import yield_features as yf  # noqa: E402

ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "data", "raw")
CELLS = os.path.join(RAW, "imd-district-window")
BOUNDARIES = os.path.join(RAW, "district-boundaries", "raichur_and_neighbours_2021.geojson")
OUT = os.path.join(ROOT, "data", "derived", "weather", "districts")
FIRST, LAST = 1991, 2025
VARS = ("rain", "tmax", "tmin")

# Window with one extra ring of rainfall cells around the districts, for the neighbour check.
RAIN_LATS = [14.0 + 0.25 * i for i in range(17)]        # 14.0 .. 18.0 N
RAIN_LONS = [75.25 + 0.25 * i for i in range(12)]       # 75.25 .. 78.0 E
TEMP_LATS, TEMP_LONS = [14.5, 15.5, 16.5, 17.5], [75.5, 76.5, 77.5]
GRID = {"rain": (RAIN_LATS, RAIN_LONS, 0.25), "tmax": (TEMP_LATS, TEMP_LONS, 1.0), "tmin": (TEMP_LATS, TEMP_LONS, 1.0)}

# Names match neighbour_audit.unit(). Boundaries are those of 2021, so Ballari still includes
# Vijayanagara and there is no shape for the smaller Ballari of 2022-23.
UNITS = {
    "Raichur": ("Raichur",),
    "Koppal": ("Koppal",),
    "Ballari (undivided, with Vijayanagara)": ("Bellary",),
    "Yadgir": ("Yadgir",),
    "Kalaburagi": ("Gulbarga",),
    "Kalaburagi (undivided, with Yadgir)": ("Gulbarga", "Yadgir"),
}
LOW, HIGH = 0.5, 2.0            # same limits as spi.flagged_years
SUSPECT_SHARE = 0.10            # a district year is suspect if such cells cover this share of it (judgement)


# ------------------------------------------------------------------ cells

def names(var):
    lats, lons, _ = GRID[var]
    return [f"{la}N_{lo}E" for la in lats for lo in lons]


def missing(var, v):
    return v <= -998 if var == "rain" else v >= 99.0


def cells_path(var, year):
    return os.path.join(CELLS, f"{var}_{year}.csv")


def decode(var, year, body):
    """[(date, [text of each cell])]: exact values, after a layout check."""
    size, fmt = (rf.NX * rf.NY, rf) if var == "rain" else (tp.N * tp.N, tp)
    days = 366 if calendar.isleap(year) else 365
    if len(body) != size * 4 * days:
        raise ValueError(f"{var} {year}: unexpected size")
    v = struct.unpack(f"<{size * days}f", body)
    sea = v[fmt.index(0, 10.0, 70.0)] if var == "rain" else v[fmt.index(0, 10.5, 70.5)]
    if not missing(var, sea):
        raise ValueError(f"{var} {year}: layout check failed, sea cell is {sea}")
    lats, lons, _ = GRID[var]
    return [((datetime.date(year, 1, 1) + datetime.timedelta(d)).isoformat(),
             [fmt.lossless(v[fmt.index(d, la, lo)]) for la in lats for lo in lons]) for d in range(days)]


def download(first=FIRST, last=LAST):
    """Fetch the national files one at a time, keep only the window, and discard the rest."""
    os.makedirs(CELLS, exist_ok=True)
    man_path, man = os.path.join(CELLS, "MANIFEST.json"), {}
    if os.path.exists(man_path):
        with open(man_path, encoding="utf-8") as fh:
            man = json.load(fh)
    earlier = {}
    for folder, name in (("imd-gridded-rainfall", "MANIFEST_IMD.json"), ("imd-gridded-temperature", "MANIFEST_IMD_TEMP.json")):
        with open(os.path.join(RAW, folder, name), encoding="utf-8") as fh:
            earlier.update({(f"rain-{k}" if k.isdigit() else k): m.get("sha256") for k, m in json.load(fh).items()})
    failed = []
    for year in range(first, last + 1):
        for var in VARS:
            key = f"{var}-{year}"
            if key in man and os.path.exists(cells_path(var, year)):
                continue
            kept = os.path.join(RAW, "imd-gridded-rainfall", f"ind{year}_rfp25.grd")
            body, errors = rf.fetch(year, None, existing=kept) if var == "rain" else tp.fetch(var, year)
            if body is None:
                failed.append(key)
                continue
            rows = decode(var, year, body)
            tmp = cells_path(var, year) + ".part"
            with open(tmp, "w", newline="", encoding="utf-8") as fh:
                w = csv.writer(fh)
                w.writerow(["date", *names(var)])
                w.writerows([d, *t] for d, t in rows)
            os.replace(tmp, cells_path(var, year))
            sha = hashlib.sha256(body).hexdigest()
            man[key] = {"url": rf.URL if var == "rain" else tp.VARS[var][0], "sha256": sha, "days": len(rows),
                        "same_file_as_2026_12_14": sha == earlier[key] if earlier.get(key) else None,
                        "retrieved_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "retries": errors}
            with open(man_path, "w", encoding="utf-8") as fh:
                json.dump(man, fh, indent=1)
            print(key, "ok", flush=True)
    print("failed:", failed or "none", flush=True)
    return failed


def load_cells(var, first=FIRST, last=LAST):
    """{date: {cell: value or None}}"""
    out = {}
    for year in range(first, last + 1):
        with open(cells_path(var, year), newline="", encoding="utf-8") as fh:
            rows = csv.reader(fh)
            head = next(rows)[1:]
            for r in rows:
                out[r[0]] = {c: None if missing(var, float(t)) else float(t) for c, t in zip(head, r[1:])}
    return out


# ------------------------------------------------------------------ area weights

def clip(ring, axis, limit, keep_below):
    """Cut a ring at one side of a box (Sutherland-Hodgman)."""
    out = []
    inside = (lambda p: p[axis] <= limit) if keep_below else (lambda p: p[axis] >= limit)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if inside(a):
            out.append(a)
        if inside(a) != inside(b):
            t = (limit - a[axis]) / (b[axis] - a[axis])
            cut = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
            cut[axis] = limit
            out.append(cut)
    return out


def ring_area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def polygon_parts(geometry):
    return [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]


def shared_area(geometry, lat, lon, step):
    """Area shared by a shape and a grid cell, in square degrees corrected for latitude."""
    h, total = step / 2, 0.0
    for rings in polygon_parts(geometry):
        for i, ring in enumerate(rings):
            r = [list(p[:2]) for p in (ring[:-1] if ring[0] == ring[-1] else ring)]
            for axis, limit, below in ((0, lon - h, False), (0, lon + h, True), (1, lat - h, False), (1, lat + h, True)):
                r = clip(r, axis, limit, below) if r else r
            if r:
                total += ring_area(r) * (1 if i == 0 else -1)       # later rings are holes
    return total * math.cos(math.radians(lat))


def load_shapes(path=BOUNDARIES):
    with open(path, encoding="utf-8") as fh:
        return {f["properties"]["shapeName"]: f["geometry"] for f in json.load(fh)["features"]}


def weights(shapes, parts, var):
    """{cell: share of the district}; shares add up to 1. The window must cover the whole district."""
    lats, lons, step = GRID[var]
    area = {f"{la}N_{lo}E": sum(shared_area(shapes[p], la, lo, step) for p in parts) for la in lats for lo in lons}
    xs = [p for n in parts for rings in polygon_parts(shapes[n]) for p in rings[0]]
    if min(p[0] for p in xs) < lons[0] - step / 2 or max(p[0] for p in xs) > lons[-1] + step / 2 \
            or min(p[1] for p in xs) < lats[0] - step / 2 or max(p[1] for p in xs) > lats[-1] + step / 2:
        raise ValueError(f"{parts}: the cell window does not cover the district")
    total = sum(area.values())
    return {c: a / total for c, a in area.items() if a > 1e-9}


def district_day(cells, w):
    """Weighted mean, or None if any needed cell is missing."""
    v = [(cells[c], s) for c, s in w.items()]
    return None if any(x is None for x, _ in v) else sum(x * s for x, s in v)


# ------------------------------------------------------------------ suspect rainfall years

def suspect_cells(rain, first=FIRST, last=LAST):
    """{year: cells whose annual total is < 0.5 or > 2 times the median of the 8 cells around them}."""
    total = {}
    for day, cells in rain.items():
        t = total.setdefault(int(day[:4]), {})
        for c, v in cells.items():
            t[c] = None if v is None or (c in t and t[c] is None) else t.get(c, 0.0) + v
    out = {}
    for year in range(first, last + 1):
        out[year] = set()
        for i, la in enumerate(RAIN_LATS[1:-1], 1):
            for j, lo in enumerate(RAIN_LONS[1:-1], 1):
                own = total[year][f"{la}N_{lo}E"]
                around = [total[year][f"{RAIN_LATS[i + a]}N_{RAIN_LONS[j + b]}E"] for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
                around = [x for x in around if x is not None]
                if own is None or len(around) < 5:
                    continue
                middle = statistics.median(around)
                if own < LOW * middle or own > HIGH * middle:
                    out[year].add(f"{la}N_{lo}E")
    return out


# ------------------------------------------------------------------ build and check

def district_series():
    shapes = load_shapes()
    grids = {v: load_cells(v) for v in VARS}
    w = {u: {v: weights(shapes, parts, v) for v in VARS} for u, parts in UNITS.items()}
    daily = {u: {v: {d: district_day(c, w[u][v]) for d, c in grids[v].items()} for v in VARS} for u in UNITS}
    return grids, w, daily


def season_table(daily, w, suspect, season="kharif", first=FIRST, last=LAST):
    rows = []
    for u in UNITS:
        for year in range(first, last + 1):
            wx, why = yf.season_weather(year, season, daily[u])
            share = sum(s for c, s in w[u]["rain"].items() if c in suspect[year])
            rows.append({"district": u, "season": season, "year": f"{year}-{(year + 1) % 100:02d}", **(wx or {}),
                         "suspect_rain_share": round(share, 3), "suspect_rain": share >= SUSPECT_SHARE, "missing": why})
    return rows


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, list(max(rows, key=len)))
        w.writeheader()
        w.writerows(rows)


def build():
    grids, w, daily = district_series()
    suspect = suspect_cells(grids["rain"])
    os.makedirs(OUT, exist_ok=True)
    days = [{"district": u, "date": d, **{f"{v}_{'mm' if v == 'rain' else 'c'}": None if daily[u][v][d] is None else round(daily[u][v][d], 3) for v in VARS}}
            for u in UNITS for d in sorted(grids["rain"])]
    write_csv(os.path.join(OUT, "district_daily_weather.csv"), days)
    table = season_table(daily, w, suspect)
    write_csv(os.path.join(OUT, "district_kharif_weather.csv"), table)
    with open(os.path.join(OUT, "cell_weights.json"), "w", encoding="utf-8") as fh:
        json.dump(w, fh, indent=1)
    print(f"{len(days)} district days, {len(table)} district seasons in {os.path.relpath(OUT, ROOT)}")


def check():
    grids, w, daily = district_series()
    suspect = suspect_cells(grids["rain"])
    table = season_table(daily, w, suspect)
    with open(os.path.join(CELLS, "MANIFEST.json"), encoding="utf-8") as fh:
        man = json.load(fh)
    # The earlier Sindhanur extraction must hold the same values.
    old = {"compared": 0, "different": 0}
    for var, folder, name, prefix in (("rain", "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv", "rf_"),
                                      ("tmax", "imd-gridded-temperature", "sindhanur_3x3_daily_tmax_degC.csv", ""),
                                      ("tmin", "imd-gridded-temperature", "sindhanur_3x3_daily_tmin_degC.csv", "")):
        with open(os.path.join(RAW, folder, name), newline="") as fh:
            for r in csv.DictReader(fh):
                for c, t in r.items():
                    if c != "date":
                        new = grids[var][r["date"]][c[len(prefix):]]
                        old["compared"] += 1
                        old["different"] += new != (None if missing(var, float(t)) else float(t))
    summary = {}
    for u in UNITS:
        rows = [r for r in table if r["district"] == u]
        ok = [r for r in rows if not r["missing"]]
        summary[u] = {"rain_cells": len(w[u]["rain"]), "temperature_cells": len(w[u]["tmax"]), "kharif_seasons": len(ok),
                      "missing_days": {v: sum(x is None for x in daily[u][v].values()) for v in VARS},
                      "tmin_above_tmax_days": sum(a is not None and b is not None and a > b for a, b in zip(daily[u]["tmin"].values(), daily[u]["tmax"].values())),
                      "highest_rain_day_mm": round(max(x for x in daily[u]["rain"].values() if x is not None), 1),
                      "suspect_rain_years": {r["year"]: r["suspect_rain_share"] for r in rows if r["suspect_rain_share"] > 0},
                      **{f: [round(g(r[f] for r in ok), 1) for g in (min, statistics.fmean, max)] for f in ("season_rain_mm", "longest_dry_spell_days", "heat_days_tmax_ge_35", "season_tmax_mean_c")}}
    return {"note": "Weather only. Yields were not read and no model was fitted.",
            "files": len(man), "same_file_as_earlier_download": sum(m["same_file_as_2026_12_14"] is True for m in man.values()),
            "earlier_sindhanur_values": old, "districts": summary}


def main(argv=None):
    a = sys.argv[1:] if argv is None else argv
    if a and a[0] == "download":
        return 1 if download(*(int(x) for x in a[1:3])) else 0
    if a == ["build"]:
        build()
        return 0
    if a == ["check"]:
        print(json.dumps(check(), indent=1))
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
