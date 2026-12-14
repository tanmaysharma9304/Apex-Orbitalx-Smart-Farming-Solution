"""
Feature engineering for the Raichur district yield model (standard library only).

Only features that actually exist are used. Every candidate is built, then
`select_features` keeps those present for (almost) every usable year AND not
constant, in a FIXED priority order (never chosen by looking at the target),
capped at MAX_FEATURES (feasibility report: ~10 samples per feature).

Candidates and their real sources
  weather     IMD gridded data already in data/raw/ (1991-2025):
              rainfall = 0.25 deg, mean of the 3x3 cells around Sindhanur
              (covers only part of Raichur district - a documented gap);
              Tmax/Tmin = 4 IMD 1 deg cells covering the district.
  irrigation  irrigated share = irrigated area / crop area, only where the
              yield file provides irrigated area (ICRISAT irrigation tables).
              No canal-release data exists yet.
  area        log of cultivated area of the crop (from the yield file itself;
              area is not the target, but it is only final after the season).
  soil        SoilGrids topsoil means at 3 rural points near Sindhanur:
              modelled, one value for every year, so it is CONSTANT within a
              district time series and is dropped automatically.
  crop/season one-hot, only when several series are pooled into one model.

All weather windows end with the season, so every model built on them is an
END-OF-SEASON estimate, never a pre-sowing forecast.
"""

from __future__ import annotations

import csv
import datetime
import json
import math
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import spi  # noqa: E402  (rainfall loader + data-driven suspect-year flags)

# Crop-year convention of DES/ICRISAT: crop year Y = Kharif of Y, Rabi Oct Y - Feb Y+1.
SEASONS = {
    "kharif": ((0, 6, 1), (0, 10, 31)),
    "autumn": ((0, 6, 1), (0, 10, 31)),
    "rabi": ((0, 10, 1), (1, 2, 28)),
    "winter": ((0, 10, 1), (1, 2, 28)),
    "summer": ((1, 2, 1), (1, 5, 31)),
    "wholeyear": ((0, 6, 1), (1, 5, 31)),
    "total": ((0, 6, 1), (1, 2, 28)),   # ICRISAT annual totals: main cropping period
}
TEMP_CELLS = ["15.5N_76.5E", "15.5N_77.5E", "16.5N_76.5E", "16.5N_77.5E"]
TEMP_UNDEF = 99.9
DRY_DAY_MM = 2.5
HEAT_DAY_C = 35.0
MAX_FEATURES = 4
MIN_FEATURE_COVERAGE = 0.9

# Fixed priority (feasibility report §3.1): water supply first, then heat, then the rest.
PRIORITY = [
    "season_rain_mm", "longest_dry_spell_days", "heat_days_tmax_ge_35", "irrigated_share",
    "season_tmax_mean_c", "season_tmin_mean_c", "log_area_ha",
    "soil_ph_0_30cm", "soil_clay_pct_0_30cm", "soil_soc_g_kg_0_30cm",
]
SOURCES = {
    "season_rain_mm": "IMD 0.25 deg rainfall, 3x3 cells around Sindhanur (partial district coverage)",
    "longest_dry_spell_days": f"IMD 0.25 deg rainfall, consecutive days < {DRY_DAY_MM} mm",
    "heat_days_tmax_ge_35": f"IMD 1 deg Tmax, days >= {HEAT_DAY_C} C, cells {TEMP_CELLS}",
    "season_tmax_mean_c": "IMD 1 deg Tmax, season mean",
    "season_tmin_mean_c": "IMD 1 deg Tmin, season mean",
    "irrigated_share": "irrigated area / crop area from the yield file (ICRISAT irrigation tables)",
    "log_area_ha": "cultivated area from the yield file",
    "soil_ph_0_30cm": "SoilGrids 2.0 modelled, 3 rural points (constant over years)",
    "soil_clay_pct_0_30cm": "SoilGrids 2.0 modelled, 3 rural points (constant over years)",
    "soil_soc_g_kg_0_30cm": "SoilGrids 2.0 modelled, 3 rural points (constant over years)",
}


def _temps(path):
    out = {}
    if not os.path.exists(path):
        return out
    with open(path, newline="") as fh:
        for r in csv.DictReader(fh):
            vals = []
            for c in TEMP_CELLS:
                try:
                    vals.append(float(r[c]))
                except (KeyError, ValueError):
                    vals.append(None)
            out[r["date"]] = None if any(v is None or v >= TEMP_UNDEF for v in vals) else statistics.fmean(vals)
    return out


def load_weather(raw):
    tdir = os.path.join(raw, "imd-gridded-temperature")
    return {
        "rain": spi.load_series(raw, "imd_mean3x3"),
        "tmax": _temps(os.path.join(tdir, "sindhanur_3x3_daily_tmax_degC.csv")),
        "tmin": _temps(os.path.join(tdir, "sindhanur_3x3_daily_tmin_degC.csv")),
        "flags": {int(y) for y in spi.flagged_years(raw)},
    }


def load_soil(raw):
    """Topsoil (0-30 cm, thickness-weighted) means over the 3 rural SoilGrids points."""
    folder = os.path.join(raw, "soilgrids")
    want = {"phh2o": "soil_ph_0_30cm", "clay": "soil_clay_pct_0_30cm", "soc": "soil_soc_g_kg_0_30cm"}
    per = {v: [] for v in want.values()}
    if not os.path.isdir(folder):
        return {}
    for name in sorted(os.listdir(folder)):
        if not name.startswith("point_") or not name.endswith(".json"):
            continue
        with open(os.path.join(folder, name), encoding="utf-8") as fh:
            layers = json.load(fh)["properties"]["layers"]
        for layer in layers:
            if layer["name"] not in want:
                continue
            d = layer["unit_measure"]["d_factor"]
            acc = wsum = 0.0
            for depth in layer["depths"]:
                top, bot = depth["range"]["top_depth"], depth["range"]["bottom_depth"]
                v = depth["values"].get("mean")
                if bot <= 30 and v is not None:
                    acc += v / d * (bot - top)
                    wsum += bot - top
            if wsum:
                per[want[layer["name"]]].append(acc / wsum)
    return {k: round(statistics.fmean(v), 3) for k, v in per.items() if v}


def season_window(year, season):
    if season not in SEASONS:
        return None
    (y0, m0, d0), (y1, m1, d1) = SEASONS[season]
    return datetime.date(year + y0, m0, d0), datetime.date(year + y1, m1, d1)


def season_weather(year, season, w):
    """Weather of one crop season, or (None, reason) if any day is missing."""
    win = season_window(year, season)
    if not win:
        return None, f"season '{season}' has no weather window"
    day, end = win
    total, spell, longest, tx, tn, heat = 0.0, 0, 0, [], [], 0
    while day <= end:
        k = day.isoformat()
        r, t = w["rain"].get(k), w["tmax"].get(k)
        if r is None or t is None:
            return None, f"weather missing on {k}"
        total += r
        spell = spell + 1 if r < DRY_DAY_MM else 0
        longest = max(longest, spell)
        tx.append(t)
        heat += t >= HEAT_DAY_C
        if w["tmin"].get(k) is not None:
            tn.append(w["tmin"][k])
        day += datetime.timedelta(days=1)
    n_days = (win[1] - win[0]).days + 1
    return {
        "season_rain_mm": round(total, 3), "longest_dry_spell_days": float(longest),
        "heat_days_tmax_ge_35": float(heat), "season_tmax_mean_c": round(statistics.fmean(tx), 3),
        "season_tmin_mean_c": round(statistics.fmean(tn), 3) if len(tn) == n_days else None,
    }, ""


def flagged_overlap(year, season, flags):
    win = season_window(year, season)
    return bool(win) and bool(set(range(win[0].year, win[1].year + 1)) & flags)


def build_rows(series_report, weather, soil):
    """Feature rows for one validated crop x season series.
    Returns (rows, excluded {year: reason}). Original values are copied, never changed."""
    rows, excluded = [], {}
    season = series_report["season"]
    for v in series_report["valid"]:
        y = v["year"]
        if flagged_overlap(y, season, weather["flags"]):
            excluded[str(y)] = "rainfall feature from a flagged year (2002-03 check)"
            continue
        wx, why = season_weather(y, season, weather)
        if wx is None:
            excluded[str(y)] = why
            continue
        feats = dict(wx)
        irr = v.get("irrigated_area_ha")
        feats["irrigated_share"] = round(irr / v["area_ha"], 4) if irr is not None else None
        feats["log_area_ha"] = round(math.log(v["area_ha"]), 4)
        feats.update(soil)
        rows.append({"series": f"{series_report['family']}|{series_report['crop']}|{season}",
                     "crop": series_report["crop"], "season": season, "year": y,
                     "yield_kg_ha": v["yield_kg_ha"], "features": feats})
    return rows, excluded


def availability(rows, names=PRIORITY):
    """Per candidate feature: coverage, constant?, available? (target never looked at)."""
    table = {}
    for f in names:
        vals = [r["features"].get(f) for r in rows]
        present = [x for x in vals if x is not None]
        cov = len(present) / len(rows) if rows else 0.0
        const = len(present) > 0 and (max(present) - min(present)) < 1e-12
        reason = ""
        if not present:
            reason = "not in data"
        elif cov < MIN_FEATURE_COVERAGE:
            reason = f"present for only {cov:.0%} of years"
        elif const:
            reason = "constant over the series (no information)"
        table[f] = {"coverage": round(cov, 3), "constant": const, "available": not reason,
                    "reason": reason, "source": SOURCES.get(f, "")}
    return table


def select_features(rows, requested=None, max_features=MAX_FEATURES):
    """Fixed-priority selection among AVAILABLE features. Rows missing a chosen
    feature are dropped (and counted), never imputed."""
    table = availability(rows)
    order = requested or PRIORITY
    unknown = [f for f in order if f not in table]
    if unknown:
        raise ValueError(f"unknown features: {unknown}")
    chosen = [f for f in order if table[f]["available"]][:max_features]
    kept = [r for r in rows if all(r["features"].get(f) is not None for f in chosen)]
    return chosen, kept, table, len(rows) - len(kept)
