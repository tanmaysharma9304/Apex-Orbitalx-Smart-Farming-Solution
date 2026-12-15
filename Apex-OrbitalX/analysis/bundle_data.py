"""
Read and check the team's prepared dataset bundle (read-only, standard library).

    python analysis/bundle_data.py [--bundle data/raw/team-bundle] [--crop data/raw/crop-yield]
                                   [--out data/derived/team-bundle]

Files are recognised by their HEADER, never by file name. An unknown header is
reported as UNRECOGNISED and skipped. Originals are never modified: values are
normalised on in-memory copies only, and blanks stay missing (None). Nothing is
imputed, rescaled or joined.

What each dataset is NOT:
  satellite     taluk-wide averages, not crop- or field-specific
  groundwater   depth to water at a few CGWB wells, not irrigation use
  canals        inventory of canal lines, not water releases or farm irrigation;
                the two inventories overlap and must never be added together
  power_daily   NASA POWER model estimates for one point, not station readings

Exit codes: 0 all files recognised and free of errors, 1 no files,
2 unrecognised files or errors found, 4 a source file changed while reading.
"""

from __future__ import annotations

import argparse
import csv
import datetime
import json
import os
import re
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yield_data as yd  # noqa: E402

ROOT = os.path.dirname(HERE)
DEFAULT_BUNDLE = os.path.join(ROOT, "data", "raw", "team-bundle")
DEFAULT_CROP = os.path.join(ROOT, "data", "raw", "crop-yield")
DEFAULT_OUT = os.path.join(ROOT, "data", "derived", "team-bundle")

LOW_PIXEL_SHARE = 0.10          # monthly mean from < 10 % of the median pixel count: flagged, kept
POWER_MISSING = -999.0
SINDHANUR_BOX = (15.3, 16.2, 76.2, 77.2)   # generous lat/lon box around the taluk (typo check only)

POWER_VARS = ("T2M", "T2MDEW", "T2M_MAX", "T2M_MIN", "RH2M", "WS2M", "GWETTOP", "GWETROOT", "GWETPROF", "PRECTOTCORR")
_GW = ("No.", "State", "District", "Taluk", "Village / Station", "Latitude", "Longitude", "Date", "Year", "Season")

# kind -> (exact header, sub-folder in data/raw/, or None for crop-yield)
SCHEMAS = {
    "crop_production": (yd.PREPARED_HEADER, "crop-yield"),
    "evi_yearly_landsat": (("Year", "Mean_EVI", "Image_Count"), "team-bundle/satellite"),
    "evi_yearly_modis": (("year", "EVI_mean", "EVI_peak", "image_count"), "team-bundle/satellite"),
    "ndvi_yearly_landsat": (("year", "NDVI_mean", "NDVI_peak", "n_images", "source"), "team-bundle/satellite"),
    "evi_monthly": (("date", "year", "month", "scenes", "EVI_mean", "pixel_count"), "team-bundle/satellite"),
    "ndvi_monthly": (("date", "year", "month", "scenes", "NDVI_mean", "pixel_count"), "team-bundle/satellite"),
    "power_daily": (("YEAR", "DOY", *POWER_VARS), "team-bundle/nasa-power"),
    "groundwater_pre": ((*_GW, "Pre-monsoon water level (mbgl)", "Data source"), "team-bundle/groundwater"),
    "groundwater_post": ((*_GW, "Post-monsoon water level (mbgl)", "Data source"), "team-bundle/groundwater"),
    "canals_bharat_maps": (("no.", "canal_class", "lining_type", "name", "state_code_in_source", "length_(km)",
                            "mid-point_latitude", "mid-point_longitude", "source_layer_id"), "team-bundle/canals"),
    "canals_soi": (("no.", "canal_name", "additional_info", "canal_type", "distributary_name", "length_(km)",
                    "mid-point_latitude", "mid-point_longitude", "taluk_(subdivision)", "district", "state",
                    "survey_date", "soi_unique_id"), "team-bundle/canals"),
}


def detect_kind(header):
    h = tuple((c or "").strip() for c in header or ())
    return next((k for k, (cols, _) in SCHEMAS.items() if cols == h), None)


def _int(v):
    """'2015' and '2015.0' -> 2015; anything else -> None."""
    x = yd.num(v)
    return int(x) if x is not None and x == int(x) else None


def _in_box(lat, lon):
    a, b, c, d = SINDHANUR_BOX
    return lat is not None and lon is not None and a <= lat <= b and c <= lon <= d


# ---------------------------------------------------------------- readers: raw rows -> typed rows + notes

def _yearly(kind, rows, errors, flags):
    out = []
    for i, r in rows:
        r = {k.lower(): v for k, v in r.items()}
        mean = yd.num(r.get("mean_evi") or r.get("evi_mean") or r.get("ndvi_mean"))
        out.append({"year": _int(r["year"]), "mean": mean, "peak": yd.num(r.get("evi_peak") or r.get("ndvi_peak")),
                    "images": _int(r.get("image_count") or r.get("n_images")), "row": i})
    _index_checks(out, errors)
    _unique(out, ("year",), errors)
    return out


def _monthly(kind, rows, errors, flags):
    out = []
    for i, r in rows:
        y, m = _int(r["year"]), _int(r["month"])
        if not y or not m or not 1 <= m <= 12 or r["date"].strip() != f"{y:04d}-{m:02d}":
            errors.append(f"row {i}: date '{r['date']}' does not match year/month")
        out.append({"year": y, "month": m, "scenes": _int(r["scenes"]),
                    "mean": yd.num(r.get("EVI_mean") or r.get("NDVI_mean")), "pixels": yd.num(r["pixel_count"]), "row": i})
    counts = [o["pixels"] for o in out if o["mean"] is not None and o["pixels"]]
    limit = LOW_PIXEL_SHARE * statistics.median(counts) if counts else 0
    for o in out:
        o["low_pixels"] = o["mean"] is not None and (o["pixels"] or 0) < limit
    flags["missing_months"] = [f"{o['year']}-{o['month']:02d}" for o in out if o["mean"] is None]
    flags["low_pixel_months"] = [f"{o['year']}-{o['month']:02d}" for o in out if o["low_pixels"]]
    _index_checks(out, errors)
    _unique(out, ("year", "month"), errors)
    return out


def _index_checks(out, errors):
    for o in out:
        for f in ("mean", "peak"):
            if o.get(f) is not None and not -1 <= o[f] <= 1:
                errors.append(f"row {o['row']}: index value {o[f]} outside -1..1")
        if o["year"] is None:
            errors.append(f"row {o['row']}: unreadable year")


def _power(kind, rows, errors, flags):
    out, missing = [], 0
    for i, r in rows:
        y, doy = _int(r["YEAR"]), _int(r["DOY"])
        day = datetime.date(y, 1, 1) + datetime.timedelta(days=doy - 1) if y and doy and doy >= 1 else None
        if day is None or day.year != y:
            errors.append(f"row {i}: invalid YEAR/DOY {r['YEAR']}/{r['DOY']}")
            continue
        rec = {"date": day.isoformat(), "row": i}
        for v in POWER_VARS:
            x = yd.num(r[v])
            rec[v] = None if x is None or x == POWER_MISSING else x
            missing += rec[v] is None
        if None not in (rec["T2M_MIN"], rec["T2M_MAX"]) and rec["T2M_MIN"] > rec["T2M_MAX"]:
            errors.append(f"row {i}: T2M_MIN > T2M_MAX")
        if rec["PRECTOTCORR"] is not None and rec["PRECTOTCORR"] < 0:
            errors.append(f"row {i}: negative rainfall")
        out.append(rec)
    _unique(out, ("date",), errors)
    days = {o["date"] for o in out}
    if days:
        a, b = (datetime.date.fromisoformat(f(days)) for f in (min, max))
        flags["missing_days"] = (b - a).days + 1 - len(days)
    flags["missing_values"] = missing
    return out


def _groundwater(kind, rows, errors, flags):
    col = SCHEMAS[kind][0][10]
    out = []
    for i, r in rows:
        y, m = _int(r["Year"]), re.match(r"(\d{1,2})-(\d{1,2})-(\d{2})$", r["Date"].strip())
        date = None
        if m and y and int(m.group(3)) == y % 100:    # dd-mm-yy; the Year column supplies the century
            try:
                date = datetime.date(y, int(m.group(2)), int(m.group(1))).isoformat()
            except ValueError:
                pass
        if date is None:
            errors.append(f"row {i}: date '{r['Date']}' invalid or different from Year {r['Year']}")
        lat, lon = yd.num(r["Latitude"]), yd.num(r["Longitude"])
        if not _in_box(lat, lon):
            errors.append(f"row {i}: coordinates missing or outside the Sindhanur area")
        if yd.norm(r["Taluk"]) != "sindhanur":
            errors.append(f"row {i}: taluk is '{r['Taluk']}'")
        out.append({"station": r["Village / Station"].strip(), "lat": lat, "lon": lon, "date": date, "year": y,
                    "depth_mbgl": yd.num(r[col]), "row": i})
    _unique(out, ("station", "date"), errors)
    flags["stations"] = len({o["station"] for o in out})
    flags["missing_levels"] = sum(o["depth_mbgl"] is None for o in out)
    return out


def _canals(kind, rows, errors, flags):
    out, soi = [], kind == "canals_soi"
    for i, r in rows:
        lat, lon = yd.num(r["mid-point_latitude"]), yd.num(r["mid-point_longitude"])
        km = yd.num(r["length_(km)"])
        if km is None or km < 0:
            errors.append(f"row {i}: missing or negative length")
        out.append({"id": r["soi_unique_id" if soi else "source_layer_id"].strip(),
                    "type": r["canal_type" if soi else "canal_class"].strip(), "length_km": km,
                    "lat": lat, "lon": lon, "row": i})
    ids = [o["id"] for o in out]
    flags["zero_length_rows"] = [o["row"] for o in out if o["length_km"] == 0]      # 0.0 in the source itself
    flags["repeated_ids"] = sorted({x for x in ids if x and ids.count(x) > 1})       # possible double counting
    flags["outside_area_box"] = sum(not _in_box(o["lat"], o["lon"]) for o in out)
    flags["length_km_total"] = round(sum(o["length_km"] or 0 for o in out), 3)
    return out


def _unique(out, keys, errors):
    seen = {}
    for o in out:
        k = tuple(o[f] for f in keys)
        if k in seen:
            errors.append(f"row {o['row']}: repeats row {seen[k]} ({', '.join(map(str, k))})")
        seen.setdefault(k, o["row"])


READERS = {"evi_yearly_landsat": _yearly, "evi_yearly_modis": _yearly, "ndvi_yearly_landsat": _yearly,
           "evi_monthly": _monthly, "ndvi_monthly": _monthly, "power_daily": _power,
           "groundwater_pre": _groundwater, "groundwater_post": _groundwater,
           "canals_bharat_maps": _canals, "canals_soi": _canals}


def read_bundle_file(path):
    """Read one CSV (read-only). Returns (report, typed rows)."""
    sha = yd.sha256(path)
    errors, flags = [], {}
    with open(path, newline="", encoding="utf-8-sig") as fh:
        reader = csv.reader(fh)
        header = next(reader, [])
        body = [(i, v) for i, v in enumerate(reader, start=2) if v]
    kind = detect_kind(header)
    rep = {"file": os.path.basename(path), "sha256": sha, "kind": kind or "UNRECOGNISED (skipped)",
           "rows": len(body), "errors": errors, "flags": flags}
    if not kind:
        return rep, []
    names = SCHEMAS[kind][0]
    good = [(i, dict(zip(names, v))) for i, v in body if len(v) == len(names)]
    errors += [f"row {i}: {len(v)} columns instead of {len(names)}" for i, v in body if len(v) != len(names)]
    if kind == "crop_production":
        crop_rep, out = yd.read_file(path)
        flags["missing"] = crop_rep.get("missing_in_raichur_records", {})
        flags["note"] = "district data; checked in detail by validate_yield_data.py"
    else:
        out = READERS[kind](kind, good, errors, flags)
    years = sorted({o["year"] if "year" in o else int(o["date"][:4]) for o in out if o.get("year") or o.get("date")})
    rep["years"] = [years[0], years[-1]] if years else None
    return rep, out


def csv_files(folder):
    return sorted(os.path.join(d, f) for d, _, fs in os.walk(folder) for f in fs if f.lower().endswith(".csv"))


def main(argv=None):
    ap = argparse.ArgumentParser(description="Check the team's dataset bundle without modifying it.")
    ap.add_argument("--bundle", default=DEFAULT_BUNDLE)
    ap.add_argument("--crop", default=DEFAULT_CROP)
    ap.add_argument("--out", default=DEFAULT_OUT)
    a = ap.parse_args(argv)
    paths = csv_files(a.bundle) + csv_files(a.crop)
    reports = [read_bundle_file(p)[0] for p in paths]
    changed = [r["file"] for p, r in zip(paths, reports) if yd.sha256(p) != r["sha256"]]
    os.makedirs(a.out, exist_ok=True)
    out = os.path.join(a.out, "bundle_validation.json")
    with open(out, "w", encoding="utf-8") as fh:
        json.dump({"generated_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
                   "originals_unchanged": not changed, "files": reports}, fh, indent=1)
    for r in reports:
        print(f"{r['file']}: {r['kind']}, {r['rows']} rows, years {r.get('years')}, errors {len(r['errors'])}")
        for e in r["errors"][:5]:
            print(f"    {e}")
        for k, v in r["flags"].items():
            print(f"    {k}: {len(v) if isinstance(v, list) else v}")
    print(f"Files: {len(reports)} | originals unchanged: {not changed}")
    if changed:
        return 4
    if not reports:
        return 1
    return 2 if any(r["errors"] or r["kind"].startswith("UNRECOGNISED") for r in reports) else 0


if __name__ == "__main__":
    sys.exit(main())
