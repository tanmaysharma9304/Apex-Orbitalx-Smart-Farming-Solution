"""Compare SPI from four rainfall series (outputs of spi.py) to support the rainfall-series decision.

Reads data/derived/spi_<series>.csv only. Usage: python -I compare_series.py <data/derived>
"""
import csv
import os
import statistics as st
import sys

SERIES = ["imd_centre", "imd_mean3x3", "era5", "power"]
YEARS_OF_INTEREST = [2002, 2003, 2012, 2023]


def load(derived, s):
    with open(os.path.join(derived, f"spi_{s}.csv"), newline="") as fh:
        return {(int(r["year"]), int(r["month"])): r for r in csv.DictReader(fh)}


def main(derived):
    data = {s: load(derived, s) for s in SERIES}
    for col in ("spi_3", "spi_6"):
        print(f"\n{col}: Pearson correlation between series (months where both are gated-valid)")
        print(" " * 12 + "".join(f"{s:>12}" for s in SERIES))
        for a in SERIES:
            line = []
            for b in SERIES:
                keys = [k for k in data[a] if data[a][k][col] and k in data[b] and data[b][k][col]]
                line.append(st.correlation([float(data[a][k][col]) for k in keys], [float(data[b][k][col]) for k in keys]))
            print(f"{a:>12}" + "".join(f"{v:12.2f}" for v in line))
        print(f"  drought months (SPI <= -1) and agreement with imd_centre:")
        ref = data["imd_centre"]
        for s in SERIES:
            keys = [k for k in ref if ref[k][col] and k in data[s] and data[s][k][col]]
            dr = [k for k in keys if float(data[s][k][col]) <= -1]
            both = sum(1 for k in keys if (float(ref[k][col]) <= -1) == (float(data[s][k][col]) <= -1))
            print(f"   {s:12s} drought months {len(dr):3d} / {len(keys)}; same drought/no-drought call as imd_centre {both / len(keys):.0%}")
    print("\nKharif indicators: SPI-3 at September (Jul-Sep), SPI-6 at October (May-Oct)")
    for y in YEARS_OF_INTEREST:
        cells = []
        for s in SERIES:
            r9, r10 = data[s].get((y, 9)), data[s].get((y, 10))
            cells.append(f"{s}: {r9['spi_3'] if r9 else '-':>5} / {r10['spi_6'] if r10 else '-':>5}")
        flag = data["imd_centre"].get((y, 10), {}).get("quality_flags", "")
        print(f"  {y}: " + " | ".join(cells) + (f"   [imd flags: {flag}]" if flag else ""))


if __name__ == "__main__":
    main(sys.argv[1])
