"""Compare the Sindhanur IMD grid cell with its 8 neighbours; write a SEPARATE 3x3-average dataset.

The original cell values are only read, never changed. The 3x3 average is a comparison product,
not a "better" rainfall series: nothing here validates which one is closer to the true taluk rainfall.

Usage: python -I grid_compare.py <data/raw> <data/derived>
"""
import csv
import json
import os
import statistics as st
import sys

CENTRE = "rf_15.75N_76.75E"


def load_imd(raw):
    with open(os.path.join(raw, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv"), newline="") as fh:
        rows = list(csv.DictReader(fh))
    cols = [c for c in rows[0] if c != "date"]
    return rows, cols


def annual(rows, col):
    out = {}
    for r in rows:
        out[int(r["date"][:4])] = out.get(int(r["date"][:4]), 0.0) + float(r[col])
    return out


def other_sources(raw):
    d = json.load(open(os.path.join(raw, "open-meteo-era5", "sindhanur_daily_1991_2025.json")))["daily"]
    era = {}
    for t, p in zip(d["time"], d["precipitation_sum"]):
        era[int(t[:4])] = era.get(int(t[:4]), 0.0) + p
    lines = open(os.path.join(raw, "nasa-power", "sindhanur_daily_1991_2025.csv")).read().splitlines()
    start = next(i for i, l in enumerate(lines) if l.startswith("-END HEADER-")) + 1
    pw = {}
    for r in csv.DictReader(lines[start:]):
        pw[int(r["YEAR"])] = pw.get(int(r["YEAR"]), 0.0) + float(r["PRECTOTCORR"])
    return era, pw


def main(raw, derived):
    os.makedirs(derived, exist_ok=True)
    rows, cols = load_imd(raw)
    undef = sum(float(r[c]) < 0 for r in rows for c in cols)
    # 1. separate 3x3 comparison dataset (originals untouched; centre copied verbatim as text)
    out = os.path.join(derived, "sindhanur_3x3_comparison_daily.csv")
    with open(out, "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["date", "centre_original_mm", "mean_3x3_mm", "min_3x3_mm", "max_3x3_mm", "centre_minus_mean_mm"])
        for r in rows:
            v = [float(r[c]) for c in cols]
            m = st.fmean(v)
            w.writerow([r["date"], r[CENTRE], f"{m:.3f}", f"{min(v):.3f}", f"{max(v):.3f}", f"{float(r[CENTRE]) - m:.3f}"])
    print(f"rows {len(rows)} ({rows[0]['date']}..{rows[-1]['date']}), undefined values {undef}; wrote {out}")
    # 2. per-cell climatology and agreement with the centre cell
    years = sorted({int(r["date"][:4]) for r in rows})
    A = {c: annual(rows, c) for c in cols}
    centre_daily = [float(r[CENTRE]) for r in rows]
    print("cell               mean annual mm  wet days/yr(>=2.5mm)  daily corr w/ centre")
    for c in cols:
        d = [float(r[c]) for r in rows]
        wet = sum(x >= 2.5 for x in d) / len(years)
        print(f"{c:18s} {st.fmean(A[c].values()):10.0f} {wet:14.1f} {st.correlation(d, centre_daily):18.2f}")
    mean3 = {y: st.fmean(A[c][y] for c in cols) for y in years}
    # 3. artefact screen: centre outside the range of all 8 neighbours, or far from their median
    print("years where the centre cell is below/above ALL 8 neighbours (annual total):")
    flagged = []
    for y in years:
        nb = [A[c][y] for c in cols if c != CENTRE]
        cy = A[CENTRE][y]
        if cy < min(nb) or cy > max(nb):
            flagged.append(y)
            print(f"   {y}: centre {cy:.0f} mm, neighbours {min(nb):.0f}-{max(nb):.0f} (median {st.median(nb):.0f})")
    print(f"   -> {len(flagged)} of {len(years)} years")
    # 4. independent gridded sources (also estimates; neither is ground truth)
    era, pw = other_sources(raw)
    ys = [y for y in years if y in era and y in pw]
    for name, s in (("centre", A[CENTRE]), ("3x3 mean", mean3)):
        a = [s[y] for y in ys]
        print(f"{name:9s} annual corr: ERA5 {st.correlation(a, [era[y] for y in ys]):.2f}, "
              f"POWER {st.correlation(a, [pw[y] for y in ys]):.2f}; mean {st.fmean(a):.0f} mm")
    print(f"ERA5 mean {st.fmean(era[y] for y in ys):.0f} mm, POWER mean {st.fmean(pw[y] for y in ys):.0f} mm")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
