"""Rule-based crop suitability for Sindhanur — RULE-BASED GUIDANCE, NOT an ML prediction.

Standard library only. Not used by the app yet.

Every requirement row MUST cite a verified source (document + page/table). Rows without a source, or with
min > max, are rejected at load time — the engine never invents or fills a requirement.

Requirements CSV columns (analysis/crop_requirements.csv):
  crop, season, factor, min, max, unit, source, source_ref, verified_on
  factor in: ph, organic_carbon_pct, season_rain_mm, mean_tmax_c, mean_tmin_c, irrigation
  (irrigation: min=1 means "needs irrigation"; max/min may be blank for one-sided limits)

Inputs (per farmer/season), each with its provenance:
  ph, organic_carbon_pct           -> from a Soil Health Card (field-tested) or SoilGrids (modelled estimate)
  season_rain_mm, mean_tmax_c ...  -> IMD climatology for Sindhanur (statistical normals)
  irrigation                       -> farmer input (1 = available)

Output per crop: status "meets all" / "partly meets" / "does not meet" / "insufficient data", the share of
requirements met, and every failing or missing factor — so a farmer or agronomist can audit the reasoning.
"""
import csv
import os
import sys

FACTORS = {"ph", "organic_carbon_pct", "season_rain_mm", "mean_tmax_c", "mean_tmin_c", "irrigation"}
REQUIRED = ["crop", "season", "factor", "min", "max", "unit", "source", "source_ref", "verified_on"]
LABEL = "Rule-based guidance (not an ML prediction)"
SOIL_PROVENANCE = {"soil_health_card": "field-tested", "soilgrids": "modelled estimate (SoilGrids 250 m)"}


class RequirementError(ValueError):
    pass


def _num(s):
    s = (s or "").strip()
    return float(s) if s else None


def load_requirements(path):
    """Load and validate requirement rows. Raises RequirementError on any unverifiable row."""
    rows = []
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        missing = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
        if missing:
            raise RequirementError(f"missing columns {missing}")
        for i, r in enumerate(reader, start=2):
            if not r["source"].strip() or not r["source_ref"].strip() or not r["verified_on"].strip():
                raise RequirementError(f"line {i}: requirement without a verified source")
            if r["factor"] not in FACTORS:
                raise RequirementError(f"line {i}: unknown factor {r['factor']!r}")
            lo, hi = _num(r["min"]), _num(r["max"])
            if lo is None and hi is None:
                raise RequirementError(f"line {i}: no limit given")
            if lo is not None and hi is not None and lo > hi:
                raise RequirementError(f"line {i}: min > max")
            rows.append({**r, "min": lo, "max": hi})
    return rows


def assess(requirements, inputs, season):
    """inputs: {factor: value}; plus optional 'soil_source' in SOIL_PROVENANCE. Returns list of crop results."""
    by_crop = {}
    for r in requirements:
        if r["season"] == season:
            by_crop.setdefault(r["crop"], []).append(r)
    soil_note = SOIL_PROVENANCE.get(inputs.get("soil_source"), "soil source not stated")
    results = []
    for crop, reqs in sorted(by_crop.items()):
        met, failed, missing = [], [], []
        for r in reqs:
            v = inputs.get(r["factor"])
            if v is None:
                missing.append(r["factor"])
                continue
            ok = (r["min"] is None or v >= r["min"]) and (r["max"] is None or v <= r["max"])
            (met if ok else failed).append({"factor": r["factor"], "value": v, "min": r["min"], "max": r["max"],
                                            "unit": r["unit"], "source": f"{r['source']} ({r['source_ref']})"})
        checked = len(met) + len(failed)
        if checked == 0 or len(missing) > checked:
            status = "insufficient data"
        elif not failed:
            status = "meets all" if not missing else "partly meets"
        else:
            status = "does not meet" if len(failed) > len(met) else "partly meets"
        results.append({"crop": crop, "season": season, "status": status, "label": LABEL,
                        "share_met": round(len(met) / len(reqs), 2), "failed": failed, "missing": missing,
                        "soil_values": soil_note})
    return results


# ---------- district reference table (crop_reference_raichur.csv) ----------
SOURCES = {
    "CRIDA-KA10-RAICHUR-2011": {
        "title": "State: KARNATAKA Agriculture Contingency Plan for District: RAICHUR",
        "publisher": "ICAR-CRIDA (district plan series); prepared with Main Agricultural Research Station, "
                     "University of Agricultural Sciences, Raichur",
        "year": "2011 (file dated 3.2.2011; area statistics 2008-09)",
        "url": "https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20(Pdf)/UAS,%20Raichur/KA10-Raichur%203.2.2011.pdf",
        "sha256": "e92e9920987ccd7dfe0e0ff0683b74f2a8b572259ef0a43c923423f06972bd93",
    },
}
DISTRICT_LABEL = "Raichur district guidance (not validated for Sindhanur)"
REF_REQUIRED = ["crop", "season", "water_regime", "attribute", "value_as_printed", "start_month", "start_week",
                "end_month", "end_week", "source_id", "page", "geographic_level", "sindhanur_validated", "note"]


def load_reference(path):
    """Validate the district reference table: every row cited, district-level, never claimed Sindhanur-validated."""
    rows = []
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        if reader.fieldnames != REF_REQUIRED:
            raise RequirementError(f"reference columns must be {REF_REQUIRED}")
        for i, r in enumerate(reader, start=2):
            if r["source_id"] not in SOURCES:
                raise RequirementError(f"line {i}: unknown source {r['source_id']!r}")
            absent = r["value_as_printed"].startswith(("not stated", "not covered"))
            if not absent and not r["page"].strip():
                raise RequirementError(f"line {i}: value without page citation")
            if r["geographic_level"] != "Raichur district":
                raise RequirementError(f"line {i}: only Raichur district-level rows are allowed here")
            if r["sindhanur_validated"] != "no":
                raise RequirementError(f"line {i}: Sindhanur validation cannot be claimed in this table")
            rows.append(r)
    return rows


def _week_index(month, week):
    return (int(month) - 1) * 4 + int(week) - 1  # 48 'weeks' per year, week 1-4 of each month


def sowing_options(reference, water_regime, month, week):
    """Crops whose printed NORMAL sowing window (Raichur district) contains the given month/week (1-4).
    Rows flagged in the note, or without parsed weeks, are never used."""
    now = _week_index(month, week)
    out = []
    for r in reference:
        if r["attribute"] != "normal_sowing_window" or r["water_regime"] != water_regime:
            continue
        if not r["start_month"] or r["note"].startswith("FLAG"):
            continue
        s, e = _week_index(r["start_month"], r["start_week"]), _week_index(r["end_month"], r["end_week"])
        inside = s <= now <= e if s <= e else (now >= s or now <= e)  # windows may cross the year end
        if inside:
            out.append({"crop": r["crop"], "season": r["season"], "window": r["value_as_printed"],
                        "label": DISTRICT_LABEL, "source": f"{r['source_id']} p.{r['page']}"})
    return out


def main(path):
    if not os.path.exists(path):
        print(f"No requirements file at {path}. Add verified rows first (see module docstring).")
        return
    reqs = load_requirements(path)
    print(f"{len(reqs)} verified requirement rows for {len({r['crop'] for r in reqs})} crops")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "crop_requirements.csv"))
