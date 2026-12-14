"""IMD 1.0 deg gridded daily max/min temperature: download yearly binaries, verify, extract 3x3 cells around Sindhanur.

Kept SEPARATE from rainfall (own folder, own manifest). Not used by SPI. Standard library only;
TLS verification always on. Values are written losslessly (shortest text that round-trips to the float32).

Format (IMD page + GrADS ctl): float32 little-endian, 31 x 31 grid, lon 67.5..97.5 E, lat 7.5..37.5 N,
step 1 deg, x fastest, then y, then day; UNDEF = 99.9 deg C. IMD note: 2008 onwards uses fewer stations (~180).

Usage: python -I imd_temperature.py <data/raw> <first year> <last year> <comma list of years to keep in full>
"""
import calendar
import csv
import datetime
import hashlib
import json
import os
import struct
import sys
import time
import urllib.parse
import urllib.request

N = 31
LAT0, LON0 = 7.5, 67.5
LATS = [14.5, 15.5, 16.5]   # 15.5 N / 76.5 E is the 1-deg cell (15-16 N, 76-77 E) containing Sindhanur
LONS = [75.5, 76.5, 77.5]
UNDEF = 99.9
VARS = {
    "tmax": ("https://www.imdpune.gov.in/cmpg/Griddata/maxtemp.php", "maxtemp", "https://www.imdpune.gov.in/cmpg/Griddata/Max_1_Bin.html"),
    "tmin": ("https://www.imdpune.gov.in/cmpg/Griddata/mintemp.php", "mintemp", "https://www.imdpune.gov.in/cmpg/Griddata/Min_1_Bin.html"),
}


def f32(x):
    return struct.unpack("<f", struct.pack("<f", x))[0]


def lossless(v):
    for p in range(1, 10):
        s = "%.*g" % (p, v)
        if f32(float(s)) == v:
            return s
    raise AssertionError(v)


def index(day, lat, lon):
    return day * N * N + int(round(lat - LAT0)) * N + int(round(lon - LON0))


def fetch(var, year):
    url, field, referer = VARS[var]
    expected = N * N * 4 * (366 if calendar.isleap(year) else 365)
    errors = []
    for attempt in range(1, 4):
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({field: year}).encode(),
                                         headers={"User-Agent": "Mozilla/5.0", "Referer": referer})
            with urllib.request.urlopen(req, timeout=300) as r:  # default context: certificate verification on
                body = r.read()
            if len(body) != expected:
                raise ValueError(f"size {len(body)} != expected {expected}")
            return body, errors
        except Exception as e:  # noqa: BLE001 - logged in manifest, retried
            errors.append(f"try{attempt} {type(e).__name__}: {str(e)[:120]}")
            print(f"  {var} {year} {errors[-1]}", flush=True)
            time.sleep(20 * attempt)
    return None, errors


def main(raw, y0, y1, keep):
    out_dir = os.path.join(raw, "imd-gridded-temperature")
    os.makedirs(out_dir, exist_ok=True)
    man_path = os.path.join(out_dir, "MANIFEST_IMD_TEMP.json")
    man = json.load(open(man_path)) if os.path.exists(man_path) else {}
    cols = [f"{la}N_{lo}E" for la in LATS for lo in LONS]
    for var in VARS:
        csv_path = os.path.join(out_dir, f"sindhanur_3x3_daily_{var}_degC.csv")
        rows = {}
        if os.path.exists(csv_path):
            with open(csv_path, newline="") as fh:
                rows = {r[0]: r[1:] for r in csv.reader(fh) if r[0] != "date"}
        for year in range(y0, y1 + 1):
            key = f"{var}-{year}"
            if man.get(key, {}).get("extracted"):
                continue
            body, errors = fetch(var, year)
            if body is None:
                man[key] = {"status": "download failed", "errors": errors}
                json.dump(man, open(man_path, "w"), indent=1)
                continue
            nd = len(body) // (N * N * 4)
            v = struct.unpack(f"<{N * N * nd}f", body)
            sea = v[index(0, 10.5, 70.5)]  # Arabian Sea point: must be UNDEF
            land = v[index(0, 15.5, 76.5)]
            if abs(sea - UNDEF) > 1e-3 or not (-10 < land < 55):
                raise SystemExit(f"{key}: layout check failed (sea {sea}, Sindhanur cell {land})")
            for d in range(nd):
                date = (datetime.date(year, 1, 1) + datetime.timedelta(d)).isoformat()
                vals = [v[index(d, la, lo)] for la in LATS for lo in LONS]
                text = [lossless(x) for x in vals]
                assert all(f32(float(t)) == x for t, x in zip(text, vals))
                rows[date] = text
            kept = year in keep
            if kept:
                open(os.path.join(out_dir, f"{var}_{year}_1deg.grd"), "wb").write(body)
            man[key] = dict(url=f"{VARS[var][0]} (POST {VARS[var][1]}={year})", bytes=len(body), days=nd,
                            sha256=hashlib.sha256(body).hexdigest(),
                            retrieved_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
                            retries=errors, layout_check="sea=99.9, land plausible", extracted=True, lossless=True,
                            full_file_kept=kept)
            with open(csv_path, "w", newline="") as fh:
                w = csv.writer(fh)
                w.writerow(["date"] + cols)
                for k in sorted(rows):
                    w.writerow([k] + rows[k])
            json.dump(man, open(man_path, "w"), indent=1)
            print(key, nd, "days ok", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), {int(x) for x in sys.argv[4].split(",") if x})
