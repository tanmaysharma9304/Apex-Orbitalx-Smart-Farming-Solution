"""Standardized Precipitation Index (SPI) for Sindhanur — quality-gated, PROVISIONAL (not validated).

Standard library only. Not used by the app. Rainfall only: temperature is never an input.

Method (McKee et al. 1993; WMO-No. 1090, 2012):
  1. Daily rainfall -> calendar-month totals. A month counts only if every day is present and >= 0.
  2. k-month running totals (k = 1, 3, 6).
  3. Per calendar month, fit a gamma distribution to the BASELINE years (1991-2020) with Thom's
     MLE approximation; zero totals use the mixed distribution H = q + (1 - q) G(x).
  4. SPI = inverse standard normal of H.

Quality gates — SPI for a (series, k, calendar month) is produced only when ALL pass, else blank + reason:
  G1 baseline completeness  >= 27 of 30 baseline years (90 %) have a complete k-month total
  G2 zero share             <= 1/3 of baseline totals are zero (dry-season months fail)
  G3 positive sample        >= 20 non-zero baseline totals
  G4 goodness of fit        Kolmogorov-Smirnov D <= 1.36/sqrt(n) (5 % level; lenient because
                            parameters are estimated — reported, not a proof of fit)

Data-quality flags (never replace observations):
  A year is flagged for the IMD Sindhanur cell when its annual total is < 0.5x or > 2x the median of
  the 8 neighbouring cells (data-driven; currently flags 2002 and 2003). Every SPI value whose k-month
  window touches a flagged year carries the flag. A sensitivity fit excluding flagged years is reported.

Usage: python -I spi.py <data/raw> <data/derived> [series ...]
  series: imd_centre (default), imd_mean3x3, era5, power
"""
import csv
import datetime
import json
import math
import os
import statistics
import sys
from collections import defaultdict

BASELINE = (1991, 2020)
SCALES = (1, 3, 6)
MIN_BASELINE_YEARS = 27
MAX_ZERO_SHARE = 1 / 3
MIN_POSITIVE = 20
KS_COEF = 1.36
CENTRE = "rf_15.75N_76.75E"  # IMD 0.25 deg cell containing Sindhanur town
FLAG_LOW, FLAG_HIGH = 0.5, 2.0
NORMAL = statistics.NormalDist()


# ---------- maths ----------
def gammainc_lower_reg(a, x):
    """Regularized lower incomplete gamma P(a, x) (series for x < a+1, else continued fraction)."""
    if x <= 0:
        return 0.0
    gln = math.lgamma(a)
    if x < a + 1:
        ap, s, d = a, 1.0 / a, 1.0 / a
        for _ in range(1000):
            ap += 1
            d *= x / ap
            s += d
            if abs(d) < abs(s) * 1e-12:
                break
        return s * math.exp(-x + a * math.log(x) - gln)
    b, c, d = x + 1 - a, 1e300, 1 / (x + 1 - a)
    h = d
    for i in range(1, 1000):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        d = 1e-300 if abs(d) < 1e-300 else d
        c = b + an / c
        c = 1e-300 if abs(c) < 1e-300 else c
        d = 1 / d
        h *= d * c
        if abs(d * c - 1) < 1e-12:
            break
    return 1 - math.exp(-x + a * math.log(x) - gln) * h


def fit_gamma(values):
    """Thom (1958) MLE approximation: shape alpha, scale beta, on strictly positive values."""
    mean = statistics.fmean(values)
    A = math.log(mean) - statistics.fmean(math.log(v) for v in values)
    alpha = (1 + math.sqrt(1 + 4 * A / 3)) / (4 * A)
    return alpha, mean / alpha


def ks_distance(values, alpha, beta):
    xs = sorted(values)
    n = len(xs)
    return max(max((i + 1) / n - gammainc_lower_reg(alpha, x / beta), gammainc_lower_reg(alpha, x / beta) - i / n)
               for i, x in enumerate(xs))


# ---------- data ----------
def days_in_month(y, m):
    return (31, 29 if y % 4 == 0 and (y % 100 or y % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)[m - 1]


def monthly_totals(daily):
    """daily: {iso date: mm or None}. Returns ({(y, m): total}, [incomplete 'YYYY-MM'])."""
    by_month = defaultdict(list)
    for date, v in daily.items():
        by_month[(int(date[:4]), int(date[5:7]))].append(v)
    totals, incomplete = {}, []
    for (y, m), vals in sorted(by_month.items()):
        if len(vals) == days_in_month(y, m) and all(v is not None and v >= 0 for v in vals):
            totals[(y, m)] = sum(vals)
        else:
            incomplete.append(f"{y}-{m:02d}")
    return totals, incomplete


def load_series(raw, name):
    """Return {date: mm} for one rainfall series. Original files are only read."""
    daily = {}
    if name.startswith("imd_"):
        with open(os.path.join(raw, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv"), newline="") as fh:
            for r in csv.DictReader(fh):
                cells = [float(v) for k, v in r.items() if k != "date"]
                if name == "imd_centre":
                    v = float(r[CENTRE])
                    daily[r["date"]] = None if v < 0 else v
                else:  # imd_mean3x3 — comparison series, not assumed more accurate
                    daily[r["date"]] = None if any(c < 0 for c in cells) else statistics.fmean(cells)
    elif name == "era5":
        d = json.load(open(os.path.join(raw, "open-meteo-era5", "sindhanur_daily_1991_2025.json")))["daily"]
        daily = dict(zip(d["time"], d["precipitation_sum"]))
    elif name == "power":
        lines = open(os.path.join(raw, "nasa-power", "sindhanur_daily_1991_2025.csv")).read().splitlines()
        start = next(i for i, l in enumerate(lines) if l.startswith("-END HEADER-")) + 1
        for r in csv.DictReader(lines[start:]):
            date = (datetime.date(int(r["YEAR"]), 1, 1) + datetime.timedelta(int(r["DOY"]) - 1)).isoformat()
            v = float(r["PRECTOTCORR"])
            daily[date] = None if v == -999 else v
    else:
        raise ValueError(f"unknown series {name}")
    return daily


def flagged_years(raw):
    """Years where the IMD Sindhanur cell's annual total is < 0.5x or > 2x its 8 neighbours' median."""
    annual = defaultdict(lambda: defaultdict(float))
    with open(os.path.join(raw, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv"), newline="") as fh:
        for r in csv.DictReader(fh):
            for k, v in r.items():
                if k != "date":
                    annual[int(r["date"][:4])][k] += float(v)
    out = {}
    for y, cells in sorted(annual.items()):
        med = statistics.median(v for k, v in cells.items() if k != CENTRE)
        ratio = cells[CENTRE] / med if med > 0 else float("nan")
        if ratio < FLAG_LOW or ratio > FLAG_HIGH:
            out[y] = f"IMD Sindhanur cell = {ratio:.2f}x neighbours' median (annual {cells[CENTRE]:.0f} vs {med:.0f} mm)"
    return out


# ---------- SPI ----------
def accumulate(totals, k):
    acc = {}
    for (y, m) in totals:
        window, yy, mm = [], y, m
        for _ in range(k):
            if (yy, mm) not in totals:
                break
            window.append(totals[(yy, mm)])
            yy, mm = (yy, mm - 1) if mm > 1 else (yy - 1, 12)
        if len(window) == k:
            acc[(y, m)] = sum(window)
    return acc


def window_years(y, m, k):
    """Calendar years touched by the k-month window ending at (y, m)."""
    first_index = y * 12 + (m - 1) - (k - 1)
    return set(range(first_index // 12, y + 1))


def fit_month(values):
    """Quality-gated fit for one calendar month. Returns (params | None, gate report)."""
    n = len(values)
    zeros = sum(v == 0 for v in values)
    pos = [v for v in values if v > 0]
    q = zeros / n if n else 1.0
    rep = {"baseline_years": n, "zero_share": round(q, 3), "positive": len(pos)}
    if n < MIN_BASELINE_YEARS:
        rep["failed"] = "G1 baseline completeness"
    elif q > MAX_ZERO_SHARE:
        rep["failed"] = "G2 zero share"
    elif len(pos) < MIN_POSITIVE:
        rep["failed"] = "G3 positive sample"
    if "failed" in rep:
        return None, rep
    alpha, beta = fit_gamma(pos)
    d, crit = ks_distance(pos, alpha, beta), KS_COEF / math.sqrt(len(pos))
    rep.update(alpha=round(alpha, 3), beta=round(beta, 2), ks_d=round(d, 3), ks_crit=round(crit, 3))
    if d > crit:
        rep["failed"] = "G4 goodness of fit"
        return None, rep
    return (alpha, beta, q), rep


def spi_value(v, params):
    alpha, beta, q = params
    h = q + (1 - q) * gammainc_lower_reg(alpha, v / beta) if v > 0 else q
    return NORMAL.inv_cdf(min(max(h, 1e-6), 1 - 1e-6))


def compute(totals, k, exclude_years=()):
    acc = accumulate(totals, k)
    out, gates = {}, {}
    for month in range(1, 13):
        base = [v for (y, m), v in acc.items()
                if m == month and BASELINE[0] <= y <= BASELINE[1] and not (window_years(y, m, k) & set(exclude_years))]
        params, rep = fit_month(base)
        gates[month] = rep
        if params:
            for (y, m), v in acc.items():
                if m == month:
                    out[(y, m)] = spi_value(v, params)
    return acc, out, gates


def run(raw, derived, series):
    os.makedirs(derived, exist_ok=True)
    flags = flagged_years(raw)
    daily = load_series(raw, series)
    totals, incomplete = monthly_totals(daily)
    report = {"series": series, "status": "PROVISIONAL - not validated", "baseline": BASELINE,
              "complete_months": len(totals), "incomplete_months": incomplete,
              "flagged_years": flags if series.startswith("imd_") else {}, "scales": {}}
    rows = defaultdict(dict)
    for k in SCALES:
        acc, spi, gates = compute(totals, k)
        _, spi_excl, _ = compute(totals, k, exclude_years=flags)
        diffs = [abs(spi[key] - spi_excl[key]) for key in spi if key in spi_excl and not (window_years(*key, k) & set(flags))]
        base = [v for (y, m), v in spi.items() if BASELINE[0] <= y <= BASELINE[1]]
        report["scales"][f"spi_{k}"] = {
            "values": len(spi),
            "months_passing_gates": sorted(m for m, g in gates.items() if "failed" not in g),
            "gates": gates,
            "baseline_mean": round(statistics.fmean(base), 3) if base else None,
            "baseline_sd": round(statistics.stdev(base), 3) if len(base) > 1 else None,
            "sensitivity_excluding_flagged_years_max_abs_change": round(max(diffs), 3) if diffs else None,
        }
        for key, v in acc.items():
            rows[key][f"rain_{k}m_mm"] = f"{v:.1f}"
            rows[key][f"spi_{k}"] = f"{spi[key]:.2f}" if key in spi else ""
            if series.startswith("imd_") and window_years(*key, k) & set(flags):
                rows[key].setdefault("flags", set()).add(f"spi_{k}:suspect_year")
    cols = [c for k in SCALES for c in (f"rain_{k}m_mm", f"spi_{k}")]
    with open(os.path.join(derived, f"spi_{series}.csv"), "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["year", "month"] + cols + ["quality_flags"])
        for (y, m) in sorted(rows):
            w.writerow([y, m] + [rows[(y, m)].get(c, "") for c in cols] + [";".join(sorted(rows[(y, m)].get("flags", ())))])
    json.dump(report, open(os.path.join(derived, f"spi_{series}_quality.json"), "w"), indent=1, default=list)
    return report


def main(raw, derived, series_list):
    for s in series_list:
        r = run(raw, derived, s)
        print(f"{s}: complete months {r['complete_months']}, incomplete {len(r['incomplete_months'])}, flagged {list(r['flagged_years'])}")
        for k, sc in r["scales"].items():
            print(f"  {k}: {sc['values']} values; months passing {sc['months_passing_gates']}; "
                  f"baseline mean {sc['baseline_mean']} sd {sc['baseline_sd']}; "
                  f"max change if flagged years excluded {sc['sensitivity_excluding_flagged_years_max_abs_change']}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:] or ["imd_centre"])
