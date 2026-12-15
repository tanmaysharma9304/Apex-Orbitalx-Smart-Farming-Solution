"""
Crop-yield CSV reading, normalisation and validation (read-only).

Standard library only. Used by validate_yield_data.py (inspection) and
train_yield_model.py (training). Original files are opened read-only and are
never modified; all cleaning happens on in-memory copies.

Scope: the target is the RAICHUR DISTRICT figure published by DES/ICRISAT.
District data does NOT represent Sindhanur Taluk; nothing here converts or
re-labels it as taluk-level data. If a file carries a taluk column, those rows
are reported separately and never mixed with district rows.

Recognised layouts
  DES      data.gov.in "District-wise, season-wise crop production statistics":
           State_Name, District_Name, Crop_Year, Season, Crop, Area (ha),
           Production (tonnes; bales/nuts for some crops)[, Yield]
  ICRISAT  District Level Data, wide: "State Name", "Dist Name", "Year",
           "<CROP> AREA (1000 ha)", "<CROP> PRODUCTION (1000 tons)",
           "<CROP> YIELD (Kg per ha)", optional "<CROP> IRRIGATED AREA (1000 ha)";
           -1 marks a missing value.
  PREPARED team file, one row per crop x season x year: state, district, taluk,
           crop, season, agricultural_year ("2014 - 2015" -> 2014), area_hectares,
           production_value, production_unit, reported_yield, yield_unit.
           The same DES statistics, so it shares the "DES" family: a year that
           is also in a data.gov.in file is compared, never counted twice.
           The stated unit is obeyed: cotton "bales" are never read as tonnes.
Anything else is reported as UNRECOGNISED and skipped (never guessed).
"""

from __future__ import annotations

import csv
import hashlib
import os
import re
import statistics

DISTRICT = "raichur"
STATE = "karnataka"
SPLIT_FROM = {"koppal": 1997}   # Koppal was carved out of Raichur in 1997
YIELD_TOLERANCE = 0.05          # reported vs production/area yield
OUTLIER_Z = 4.0                 # robust z-score; outliers are reported, never removed
PLAUSIBLE_YIELD_KG_HA = (10.0, 20000.0)   # generic sanity bounds (unit errors), not agronomy
MAX_AREA_HA = 2_000_000.0                 # any single crop above this is a unit error
# DES reports production of these crops in bales (cotton) or nuts (coconut),
# not tonnes. Blocked until the owner confirms units from the source.
UNITS_UNVERIFIED = ("cotton", "coconut", "jute", "mesta", "kapas")
PREPARED_HEADER = ("state", "district", "taluk", "crop", "season", "agricultural_year", "area_hectares",
                   "production_value", "production_unit", "reported_yield", "yield_unit")
PREPARED_UNITS = {"tonnes": "tonnes_per_hectare", "bales": "bales_per_hectare"}   # production -> yield unit
YIELD_ROUNDING = 0.00501        # source yields are rounded to 2 decimals (t/ha)
CORE_FIELDS = ("year", "crop", "season", "area_ha", "production_t")
ICRISAT_COL = re.compile(r"^(.+?) (IRRIGATED AREA|AREA|PRODUCTION|YIELD) \((.+)\)$", re.I)


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def num(v):
    try:
        x = float(str(v).replace(",", "").strip())
    except (TypeError, ValueError):
        return None
    return x if x == x and abs(x) != float("inf") else None


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def is_synthetic_name(path):
    p = path.replace("\\", "/").lower()
    return "synthetic" in os.path.basename(p) or "/tests/fixtures/" in p


# ---------------------------------------------------------------- reading

def detect_layout(header):
    cols = {norm(c) for c in header}
    if {norm(c) for c in PREPARED_HEADER} <= cols:
        return "PREPARED"
    if {"crop", "season", "area", "production"} <= cols:
        return "DES"
    if "distname" in cols and any(ICRISAT_COL.match((c or "").strip()) for c in header):
        return "ICRISAT"
    return None


def _year(text):
    """First calendar year. "2014 - 2015" and "2014-15" -> 2014; a range that is
    not two consecutive years (e.g. "2014 - 2016") is refused, not guessed."""
    text = (text or "").strip()
    if not text[:4].isdigit():
        return None
    y = int(text[:4])
    span = re.match(r"\d{4}\s*[-/]\s*(\d{4}|\d{2})$", text)
    if span and int(span.group(1)) % 100 != (y + 1) % 100:
        return None
    return y


def _des_record(k, src, rowno):
    return {
        "family": "DES", "file": src, "row": rowno, "crop": norm(k.get("crop")),
        "season": norm(k.get("season")) or "unknown", "year": _year(k.get("cropyear") or k.get("year")),
        "area_ha": num(k.get("area")), "production_t": num(k.get("production")),
        "reported_yield": num(k.get("yield")), "irrigated_area_ha": None,
    }


def _prepared_record(k, src, rowno):
    value, unit = num(k.get("productionvalue")), (k.get("productionunit") or "").strip().lower()
    tonnes = unit == "tonnes"
    matching = PREPARED_UNITS.get(unit) == (k.get("yieldunit") or "").strip().lower()
    return {
        "family": "DES", "file": src, "row": rowno, "crop": norm(k.get("crop")),
        "season": norm(k.get("season")) or "unknown", "year": _year(k.get("agriculturalyear")),
        "area_ha": num(k.get("areahectares")), "production_t": value if tonnes else None,
        "reported_yield": num(k.get("reportedyield")) if tonnes else None, "irrigated_area_ha": None,
        # anything that is not tonnes is kept as stated and excluded later, never converted
        "unit_problem": None if tonnes and matching else
        f"production in {unit}, not tonnes (not converted)" if matching else
        f"unit missing or inconsistent ('{unit}' with yield '{(k.get('yieldunit') or '').strip()}')",
        "production_value": value,
    }


def _icrisat_records(r, src, rowno):
    crops = {}
    for col, val in r.items():
        m = ICRISAT_COL.match((col or "").strip())
        if m:
            v = num(val)
            crops.setdefault(norm(m.group(1)), {})[m.group(2).upper()] = None if v is None or v < 0 else v
    out = []
    for crop, d in crops.items():
        k1000 = lambda key: None if d.get(key) is None else d[key] * 1000  # noqa: E731
        out.append({
            "family": "ICRISAT", "file": src, "row": rowno, "crop": crop, "season": "total",
            "year": _year(r.get("Year")), "area_ha": k1000("AREA"), "production_t": k1000("PRODUCTION"),
            "reported_yield": d.get("YIELD"), "irrigated_area_ha": k1000("IRRIGATED AREA"),
            "_has": set(d),
        })
    return out


def read_file(path):
    """Read one CSV (read-only). Returns (file_report, raichur_records)."""
    name = os.path.basename(path)
    report = {"file": name, "sha256": sha256(path), "bytes": os.path.getsize(path), "synthetic_name": is_synthetic_name(path)}
    with open(path, newline="", encoding="utf-8-sig", errors="replace") as fh:
        reader = csv.DictReader(fh)
        header = reader.fieldnames or []
        rows = list(reader)
    layout = detect_layout(header)
    report.update({"rows": len(rows), "columns": header, "layout": layout or "UNRECOGNISED (skipped)"})
    if not layout:
        return report, []

    st_key = "State_Name" if layout == "DES" else "State Name"
    states, districts, years, raichur_names = set(), set(), set(), set()
    taluk_cols = [c for c in header if "taluk" in norm(c) or "block" in norm(c) or "tehsil" in norm(c)]
    other_split, records, missing = {}, [], {}
    for i, r in enumerate(rows, start=2):  # row 1 = header
        k = {norm(a): b for a, b in r.items()}
        state = (k.get("statename") or k.get("state") or "").strip()
        dist = (k.get("districtname") or k.get("district") or k.get("distname") or "").strip()
        states.add(state)
        districts.add((state, dist))
        y = _year(k.get("cropyear") or k.get("agriculturalyear") or k.get("year"))
        if y:
            years.add(y)
        if norm(state) != STATE:
            continue
        if norm(dist) in SPLIT_FROM:
            other_split[dist] = other_split.get(dist, 0) + 1
            continue
        if DISTRICT not in norm(dist):
            continue
        raichur_names.add(dist)
        if taluk_cols and any((r.get(c) or "").strip() for c in taluk_cols):
            # sub-district rows: never mixed with district totals
            report.setdefault("taluk_rows_skipped", 0)
            report["taluk_rows_skipped"] += 1
            continue
        if layout == "ICRISAT":
            recs = _icrisat_records(r, name, i)
        else:
            recs = [(_prepared_record if layout == "PREPARED" else _des_record)(k, name, i)]
        for rec in recs:
            has = rec.get("_has")  # ICRISAT: only columns present in this file count as missing
            for f in CORE_FIELDS:
                if has is not None and {"area_ha": "AREA", "production_t": "PRODUCTION"}.get(f, "") not in has | {""}:
                    continue
                value = rec.get("production_value") if f == "production_t" and layout == "PREPARED" else rec[f]
                if value in (None, "", "unknown"):
                    missing[f] = missing.get(f, 0) + 1
        records += recs
    report["coverage"] = {
        "states": len(states), "districts": len(districts),
        "years": [min(years), max(years)] if years else None,
        "raichur_name_variants": sorted(raichur_names),
        "raichur_rows": len(records) if layout != "ICRISAT" else len({r["row"] for r in records}),
        "excluded_split_districts": other_split,
        "taluk_columns": taluk_cols,
        "level": "district" if not taluk_cols else "district (taluk rows reported separately)",
    }
    report["missing_in_raichur_records"] = missing
    return report, records


def read_dir(yield_dir):
    files, records = [], []
    if not os.path.isdir(yield_dir):
        return files, records
    for name in sorted(os.listdir(yield_dir)):
        path = os.path.join(yield_dir, name)
        if name.lower().endswith(".csv") and os.path.isfile(path):
            rep, recs = read_file(path)
            files.append(rep)
            records += recs
    return files, records


# ---------------------------------------------------------------- duplicates

def merge_duplicates(records):
    """One record per (family, crop, season, year).
    - identical duplicates (e.g. the same file downloaded twice): kept once, counted
    - ICRISAT partial records from different files (area/production in one,
      irrigated area in another): merged field by field
    - conflicting values: the key is marked conflicting and excluded later."""
    groups = {}
    for r in records:
        groups.setdefault((r["family"], r["crop"], r["season"], r["year"]), []).append(r)
    merged, report = [], {"exact_duplicates": 0, "merged_partial": 0, "conflicts": []}
    fields = ("area_ha", "production_t", "reported_yield", "irrigated_area_ha")
    for key, recs in groups.items():
        base = dict(recs[0])
        base["sources"] = [f"{recs[0]['file']}:{recs[0]['row']}"]
        base["unit_problem"] = next((r["unit_problem"] for r in recs if r.get("unit_problem")), None)
        conflict = False
        for other in recs[1:]:
            base["sources"].append(f"{other['file']}:{other['row']}")
            same = all(other[f] == base[f] for f in fields)
            if same:
                if any(base[f] is not None for f in fields):  # two empty partial records are not duplicates
                    report["exact_duplicates"] += 1
                continue
            for f in fields:
                if other[f] is None:
                    continue
                if base[f] is None:
                    base[f] = other[f]
                elif abs(base[f] - other[f]) > 1e-9 * max(1.0, abs(base[f])):
                    conflict = True
            if not conflict:
                report["merged_partial"] += 1
        base["conflict"] = conflict
        if conflict:
            report["conflicts"].append({"family": key[0], "crop": key[1], "season": key[2], "year": key[3],
                                        "sources": base["sources"]})
        base.pop("_has", None)
        merged.append(base)
    return merged, report


# ---------------------------------------------------------------- validation

def check_record(r):
    """Returns (exclusion_reason or None, warnings, yield_kg_ha or None)."""
    warn = []
    if r["year"] is None:
        return "no year", warn, None
    if r.get("unit_problem"):
        return r["unit_problem"], warn, None
    if r.get("conflict"):
        return "conflicting duplicate values", warn, None
    if r["area_ha"] is None or r["production_t"] is None:
        return "missing area or production", warn, None
    if r["area_ha"] <= 0 or r["production_t"] < 0:
        return "zero/negative area or negative production", warn, None
    if r["area_ha"] > MAX_AREA_HA:
        return "area implausibly large (unit error?)", warn, None
    yld = r["production_t"] * 1000 / r["area_ha"]
    rep = r["reported_yield"]
    if rep:  # reported value may be kg/ha or t/ha depending on the file version
        if all(abs(rep - c) / rep > YIELD_TOLERANCE for c in (yld, yld / 1000)) and abs(rep - yld / 1000) > YIELD_ROUNDING:
            return "reported yield != production/area", warn, None
    if yld == 0:
        return "zero yield", warn, None
    if not PLAUSIBLE_YIELD_KG_HA[0] <= yld <= PLAUSIBLE_YIELD_KG_HA[1]:
        return f"yield {yld:.0f} kg/ha outside sanity bounds (unit error?)", warn, None
    irr = r.get("irrigated_area_ha")
    if irr is not None and irr > r["area_ha"] * 1.01:
        warn.append("irrigated area > crop area (irrigated share not used)")
    if r["family"] == "DES" and any(r["year"] <= y for y in SPLIT_FROM.values()):
        warn.append("boundary-change year (Koppal split 1997): district area may differ")
    return None, warn, yld


def _robust_z(values):
    med = statistics.median(values)
    dev = [abs(v - med) for v in values]
    scale = statistics.median(dev) * 1.4826 or statistics.fmean(dev) * 1.2533  # MeanAD fallback when MAD = 0
    return [(v - med) / scale if scale else 0.0 for v in values]


def validate(records):
    """Group into crop x season series and run every check.
    Returns {series_key: report} where report['valid'] holds clean rows."""
    merged, dup = merge_duplicates(records)
    series = {}
    for r in merged:
        series.setdefault((r["family"], r["crop"], r["season"]), []).append(r)
    out = {}
    for key, recs in sorted(series.items()):
        rep = {"family": key[0], "crop": key[1], "season": key[2], "records": len(recs),
               "excluded": {}, "warnings": {}, "valid": []}
        for r in sorted(recs, key=lambda x: x["year"] or 0):
            why, warn, yld = check_record(r)
            if why:
                rep["excluded"][str(r["year"])] = why
                continue
            if warn:
                rep["warnings"][str(r["year"])] = warn
            irr = r.get("irrigated_area_ha")
            rep["valid"].append({"year": r["year"], "yield_kg_ha": round(yld, 3), "area_ha": r["area_ha"],
                                 "irrigated_area_ha": irr if irr is not None and irr <= r["area_ha"] * 1.01 else None,
                                 "sources": r["sources"]})
        years = [v["year"] for v in rep["valid"]]
        rep["years"] = [years[0], years[-1]] if years else None
        rep["n_valid"] = len(years)
        rep["gaps"] = sorted(set(range(years[0], years[-1] + 1)) - set(years)) if years else []
        stated = sorted({r["unit_problem"] for r in recs if r.get("unit_problem")})
        rep["units"] = ("; ".join(stated) + " - blocked" if stated else
                        "UNVERIFIED (bales/nuts in DES) - blocked" if any(u in key[1] for u in UNITS_UNVERIFIED) else "ok")
        vals = [v["yield_kg_ha"] for v in rep["valid"]]
        rep["outliers_level"], rep["outliers_change"] = [], []
        if len(vals) >= 5:
            rep["outliers_level"] = [y for y, z in zip(years, _robust_z(vals)) if abs(z) > OUTLIER_Z]
            changes = [b - a for a, b in zip(vals, vals[1:])]
            rep["outliers_change"] = [y for y, z in zip(years[1:], _robust_z(changes)) if abs(z) > OUTLIER_Z]
        out[key] = rep
    return out, dup
