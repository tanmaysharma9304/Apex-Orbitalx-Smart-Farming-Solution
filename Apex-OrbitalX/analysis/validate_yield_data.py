"""
Inspect incoming crop-yield CSV files WITHOUT modifying them.

    python analysis/validate_yield_data.py [--yield-dir data/raw/crop-yield] [--out data/derived/yield/validation]

Standard library only (works in backend/.venv). For every CSV it reports:
layout, SHA-256, geographical coverage (states, districts, Raichur name
variants, excluded split districts, taluk columns), missing values, duplicates
(exact / merged / conflicting), unit checks, outliers (level and year-to-year
change, reported - never removed), year gaps, weather-feature availability and
whether each crop x season series is ready for training.

Writes (into --out, never into the raw folder):
  yield_validation.json   full machine-readable report
  yield_validation.md     human-readable summary
  yield_clean.csv         normalised valid rows (a derived copy; originals untouched)

Every file is hashed before and after inspection; the run fails if any
original changed. Exit codes: 0 at least one series ready, 1 no CSV found,
2 files found but no series ready, 4 an original file changed.
"""

from __future__ import annotations

import argparse
import csv
import datetime
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import train_yield_model as tym  # noqa: E402  (gate + prepare; ML libraries are imported lazily)
import yield_data as yd  # noqa: E402

DEFAULT_OUT = os.path.join(tym.DEFAULT_OUT, "validation")


def snapshot(folder):
    if not os.path.isdir(folder):
        return {}
    return {n: yd.sha256(os.path.join(folder, n)) for n in sorted(os.listdir(folder))
            if os.path.isfile(os.path.join(folder, n))}


def validate(yield_dir, weather_raw, out):
    before = snapshot(yield_dir)
    files, dup, prepared = tym.prepare(yield_dir, weather_raw)
    after = snapshot(yield_dir)
    changed = sorted(n for n in before if before[n] != after.get(n))
    report = {
        "generated_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "yield_dir": os.path.relpath(yield_dir, tym.ROOT) if yield_dir.startswith(tym.ROOT) else yield_dir,
        "scope": "Raichur DISTRICT statistics. Not Sindhanur-specific; never relabelled as taluk data.",
        "originals_unchanged": not changed, "changed_files": changed,
        "files": files, "duplicates": dup, "series": [],
        "non_csv_files": sorted(n for n in before if not n.lower().endswith(".csv")),
    }
    for p in prepared:
        rep = p["report"]
        report["series"].append({
            "family": rep["family"], "crop": rep["crop"], "season": rep["season"], "records": rep["records"],
            "years": rep["years"], "n_valid": rep["n_valid"], "gaps": rep["gaps"], "units": rep["units"],
            "excluded_years": rep["excluded"], "warnings": rep["warnings"],
            "outliers_level": rep["outliers_level"], "outliers_change": rep["outliers_change"],
            "feature_excluded_years": p["feature_excluded"], "rows_dropped_missing_feature": p["rows_dropped_missing_feature"],
            "n_usable": len(p["rows"]), "features_selected": p["chosen"], "feature_availability": p["availability"],
            "ready_for_training": not p["gate"], "not_ready_reasons": p["gate"],
        })
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "yield_validation.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=1, default=str)
    with open(os.path.join(out, "yield_clean.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["family", "crop", "season", "year", "yield_kg_ha", "area_ha", "irrigated_area_ha", "sources", "level"])
        for p in prepared:
            for v in p["report"]["valid"]:
                w.writerow([p["key"][0], p["key"][1], p["key"][2], v["year"], v["yield_kg_ha"], v["area_ha"],
                            "" if v["irrigated_area_ha"] is None else v["irrigated_area_ha"], ";".join(v["sources"]),
                            "Raichur district"])
    with open(os.path.join(out, "yield_validation.md"), "w", encoding="utf-8") as fh:
        fh.write(markdown(report))
    return report


def markdown(r):
    L = [f"# Crop-yield validation report ({r['generated_utc']})", "",
         f"Folder: `{r['yield_dir']}`. {r['scope']}", "",
         f"Originals unchanged: **{'yes' if r['originals_unchanged'] else 'NO: ' + ', '.join(r['changed_files'])}**", ""]
    if not r["files"]:
        L += ["**No CSV files found.** See `docs/YIELD_DATA_GUIDE.md`.", ""]
    L += ["## Files", "", "| File | Layout | Rows | Raichur rows | Years | Name variants | Excluded split districts | Missing (Raichur) |",
          "|---|---|---|---|---|---|---|---|"]
    for f in r["files"]:
        c = f.get("coverage", {})
        L.append(f"| {f['file']} | {f['layout']} | {f['rows']} | {c.get('raichur_rows', 0)} | {c.get('years')} | "
                 f"{', '.join(c.get('raichur_name_variants', [])) or '-'} | {c.get('excluded_split_districts') or '-'} | "
                 f"{f.get('missing_in_raichur_records') or '-'} |")
    d = r["duplicates"]
    L += ["", f"Duplicates: {d['exact_duplicates']} exact (kept once), {d['merged_partial']} merged partial, "
              f"{len(d['conflicts'])} conflicting (excluded).", "", "## Series", "",
          "| Crop | Season | Source | Years | Valid | Usable | Gaps | Units | Outliers (level / change) | Features | Ready |",
          "|---|---|---|---|---|---|---|---|---|---|---|"]
    for s in r["series"]:
        ready = "✅" if s["ready_for_training"] else "⛔ " + "; ".join(s["not_ready_reasons"])
        L.append(f"| {s['crop']} | {s['season']} | {s['family']} | {s['years']} | {s['n_valid']} | {s['n_usable']} | "
                 f"{len(s['gaps'])} | {s['units']} | {s['outliers_level'] or '-'} / {s['outliers_change'] or '-'} | "
                 f"{', '.join(s['features_selected']) or '-'} | {ready} |")
    L += ["", "Excluded years and reasons are listed per series in `yield_validation.json`. "
              "Outliers are reported for review and are NOT removed.", ""]
    return "\n".join(L)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Inspect crop-yield CSVs without modifying them.")
    ap.add_argument("--yield-dir", default=tym.DEFAULT_YIELD_DIR)
    ap.add_argument("--weather-raw", default=tym.DEFAULT_WEATHER_RAW)
    ap.add_argument("--out", default=DEFAULT_OUT)
    a = ap.parse_args(argv)
    r = validate(a.yield_dir, a.weather_raw, a.out)
    print(f"Files: {len(r['files'])} | series: {len(r['series'])} | ready: {sum(s['ready_for_training'] for s in r['series'])}"
          f" | originals unchanged: {r['originals_unchanged']}")
    for f in r["files"]:
        print(f"  {f['file']}: {f['layout']}, {f['rows']} rows, Raichur rows {f.get('coverage', {}).get('raichur_rows', 0)}")
    for s in r["series"]:
        print(f"  {s['family']} {s['crop']} {s['season']}: years {s['years']}, usable {s['n_usable']}, "
              f"{'READY' if s['ready_for_training'] else 'not ready: ' + '; '.join(s['not_ready_reasons'])}")
    print(f"Report: {os.path.join(a.out, 'yield_validation.md')}")
    if not r["originals_unchanged"]:
        return 4
    if not r["files"]:
        return 1
    return 0 if any(s["ready_for_training"] for s in r["series"]) else 2


if __name__ == "__main__":
    sys.exit(main())
