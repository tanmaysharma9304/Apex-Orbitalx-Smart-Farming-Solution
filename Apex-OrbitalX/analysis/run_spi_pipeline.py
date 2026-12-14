"""Reproducible PROVISIONAL / EXPERIMENTAL SPI pipeline for Sindhanur (Phase 3 Step 4).

NOT an ML prediction. NOT validated. NOT for farmer-facing alerts.

Steps
  1. Record SHA-256 of the input rainfall extract (originals are only read, never modified).
  2. Daily IMD rainfall -> calendar-month totals (incomplete / missing months excluded) -> SPI-1/3/6
     via spi.py (gamma + zero-mixture, 1991-2020 baseline, quality gates G1-G4).
  3. Primary series: IMD Sindhanur cell (original). Companion: IMD 3x3 mean (sensitivity only).
  4. McKee category per value; agreement flag: 'agree' / 'UNCERTAIN (series disagree)' / 'n/a'.
  5. Data-quality flags (2002-03, data-driven) carried on every value whose window touches them.
  6. Write data/derived/spi_sindhanur_PROVISIONAL.csv + spi_sindhanur_PROVISIONAL_meta.json.

Usage (from Apex-OrbitalX/):  python -I analysis/run_spi_pipeline.py data/raw data/derived
"""
import csv
import datetime
import hashlib
import json
import os
import platform
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import spi  # noqa: E402

STATUS = "PROVISIONAL / EXPERIMENTAL - not validated against official drought records or independent rainfall observations"
INPUT_REL = os.path.join("imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv")
def category(v):
    """McKee et al. (1993) classes; boundaries: >=2, >=1.5, >=1, (-1,1), (-1.5,-1], (-2,-1.5], <=-2."""
    if v is None:
        return ""
    if v >= 2.0:
        return "extremely wet"
    if v >= 1.5:
        return "very wet"
    if v >= 1.0:
        return "moderately wet"
    if v > -1.0:
        return "near normal"
    if v > -1.5:
        return "moderate drought"
    if v > -2.0:
        return "severe drought"
    return "extreme drought"


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def series_spi(raw, name):
    totals, incomplete = spi.monthly_totals(spi.load_series(raw, name))
    out = {}
    gates = {}
    for k in spi.SCALES:
        acc, values, g = spi.compute(totals, k)
        out[k] = (acc, values)
        gates[k] = g
    return totals, incomplete, out, gates


def main(raw, derived):
    os.makedirs(derived, exist_ok=True)
    src = os.path.join(raw, INPUT_REL)
    digest_before = sha256(src)
    flags = spi.flagged_years(raw)
    daily_centre = spi.load_series(raw, "imd_centre")
    observed = [d for d, v in daily_centre.items() if v is not None]
    last_obs = max(observed) if observed else None
    c_tot, c_inc, c_spi, c_gates = series_spi(raw, "imd_centre")
    _, m_inc, m_spi, _ = series_spi(raw, "imd_mean3x3")
    rows, counts = [], {k: {"values": 0, "uncertain": 0, "flagged": 0} for k in spi.SCALES}
    for (y, m) in sorted(c_tot):
        row = {"year": y, "month": m, "status": "PROVISIONAL/EXPERIMENTAL", "rain_1m_mm": f"{c_tot[(y, m)]:.1f}"}
        notes = []
        for k in spi.SCALES:
            acc, vals = c_spi[k]
            mv = m_spi[k][1].get((y, m))
            v = vals.get((y, m))
            row[f"spi_{k}"] = f"{v:.2f}" if v is not None else ""
            row[f"category_{k}"] = category(v)
            row[f"companion_3x3_spi_{k}"] = f"{mv:.2f}" if mv is not None else ""
            if v is None or mv is None:
                agree = "n/a"
            else:
                agree = "agree" if category(v) == category(mv) else "UNCERTAIN (series disagree)"
                counts[k]["values"] += 1
                counts[k]["uncertain"] += agree.startswith("UNCERTAIN")
            row[f"agreement_{k}"] = agree
            if v is None and (y, m) in acc:
                gate = c_gates[k][m].get("failed", "")
                notes.append(f"spi_{k} not computed: {gate}")
            if spi.window_years(y, m, k) & set(flags):
                notes.append(f"spi_{k}: window includes suspect year")
                counts[k]["flagged"] += v is not None
        row["quality_notes"] = "; ".join(notes)
        rows.append(row)
    cols = ["year", "month", "status", "rain_1m_mm"] + [c for k in spi.SCALES for c in
            (f"spi_{k}", f"category_{k}", f"companion_3x3_spi_{k}", f"agreement_{k}")] + ["quality_notes"]
    out_csv = os.path.join(derived, "spi_sindhanur_PROVISIONAL.csv")
    with open(out_csv, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    if sha256(src) != digest_before:
        raise SystemExit("input changed during run - aborting")
    years = sorted({y for y, _ in c_tot})
    meta = {
        "status": STATUS,
        "not_for": ["farmer-facing alerts", "presentation as an ML prediction"],
        "generated_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "python": platform.python_version(),
        "input": {"file": INPUT_REL.replace("\\", "/"), "sha256": digest_before,
                  "source": "IMD 0.25 deg gridded daily rainfall (Pai et al. 2014), lossless extract"},
        "series": {"primary": f"IMD cell {spi.CENTRE} (original values)", "companion": "IMD 3x3 mean (sensitivity only)"},
        "coverage": {"years": [years[0], years[-1]], "first_month": f"{min(c_tot)[0]}-{min(c_tot)[1]:02d}",
                     "last_month": f"{max(c_tot)[0]}-{max(c_tot)[1]:02d}", "last_observation_date": last_obs,
                     "complete_months": len(c_tot),
                     "incomplete_months_primary": c_inc, "incomplete_months_companion": m_inc},
        "method": {"baseline": spi.BASELINE, "scales_months": spi.SCALES, "distribution": "gamma (Thom MLE) + zero mixture H=q+(1-q)G",
                   "gates": {"G1_min_baseline_years": spi.MIN_BASELINE_YEARS, "G2_max_zero_share": round(spi.MAX_ZERO_SHARE, 3),
                             "G3_min_positive": spi.MIN_POSITIVE, "G4_ks_coefficient": spi.KS_COEF},
                   "categories": "McKee et al. 1993"},
        "flags": {str(y): why for y, why in flags.items()},
        "months_passing_gates_primary": {f"spi_{k}": sorted(m for m, g in c_gates[k].items() if "failed" not in g) for k in spi.SCALES},
        "agreement_with_companion": {f"spi_{k}": c for k, c in counts.items()},
    }
    with open(os.path.join(derived, "spi_sindhanur_PROVISIONAL_meta.json"), "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=1)
    return meta


if __name__ == "__main__":
    m = main(sys.argv[1], sys.argv[2])
    print(m["status"])
    print("coverage", m["coverage"]["years"], "complete months", m["coverage"]["complete_months"],
          "incomplete", len(m["coverage"]["incomplete_months_primary"]))
    print("months passing gates", m["months_passing_gates_primary"])
    print("agreement with 3x3 companion", m["agreement_with_companion"])
    print("flags", list(m["flags"]))
