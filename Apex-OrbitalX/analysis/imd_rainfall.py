"""IMD 0.25 deg gridded daily rainfall: download yearly binaries, verify, extract the Sindhanur 3x3 cells.

Standard library only. TLS certificate verification is ALWAYS on (urllib default context);
certificate errors are retried like any other failure, never bypassed.

File format (IMD page + its GrADS control file): float32 little-endian, x = 135 longitudes from
66.5 E, y = 129 latitudes from 6.5 N, step 0.25 deg, x fastest, then y, then day; UNDEF = -999.

Values are written LOSSLESSLY: the shortest decimal text that converts back to the identical
float32, and every written value is re-checked against the original binary before saving.

Usage: python -I imd_rainfall.py <data/raw> <first year> <last year> <comma list of years to keep in full>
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

NX, NY = 135, 129
LATS = [15.5, 15.75, 16.0]
LONS = [76.5, 76.75, 77.0]
URL = "https://www.imdpune.gov.in/cmpg/Griddata/rainfall.php"
REFERER = "https://www.imdpune.gov.in/cmpg/Griddata/Rainfall_25_Bin.html"
TRIES = 3


def f32(x):
    return struct.unpack("<f", struct.pack("<f", x))[0]


def lossless(v):
    """Shortest decimal string that round-trips to exactly this float32."""
    for p in range(1, 10):
        s = "%.*g" % (p, v)
        if f32(float(s)) == v:
            return s
    raise AssertionError(v)


def index(day, lat, lon):
    return day * NX * NY + int(round((lat - 6.5) / 0.25)) * NX + int(round((lon - 66.5) / 0.25))


def fetch(year, partial_dir, existing=None):
    expected = NX * NY * 4 * (366 if calendar.isleap(year) else 365)
    if existing and os.path.exists(existing) and os.path.getsize(existing) == expected:
        return open(existing, "rb").read(), []
    errors = []
    for attempt in range(1, TRIES + 1):
        try:
            req = urllib.request.Request(
                URL, data=urllib.parse.urlencode({"rain": year}).encode(),
                headers={"User-Agent": "Mozilla/5.0", "Referer": REFERER})
            with urllib.request.urlopen(req, timeout=600) as r:  # default SSL context: verification on
                body = r.read()
            if len(body) != expected:
                raise ValueError(f"size {len(body)} != expected {expected}")
            return body, errors
        except Exception as e:  # noqa: BLE001 - recorded in manifest, retried
            msg = f"try{attempt} {type(e).__name__}: {str(e)[:120]}"
            errors.append(msg)
            print(f"  {year} {msg}", flush=True)
            time.sleep(20 * attempt)
    return None, errors


def main(raw, y0, y1, keep):
    out_dir = os.path.join(raw, "imd-gridded-rainfall")
    os.makedirs(out_dir, exist_ok=True)
    man_path = os.path.join(out_dir, "MANIFEST_IMD.json")
    csv_path = os.path.join(out_dir, "sindhanur_3x3_daily_rainfall_mm.csv")
    man = json.load(open(man_path)) if os.path.exists(man_path) else {}
    rows = {}
    if os.path.exists(csv_path):
        with open(csv_path, newline="") as fh:
            for r in csv.reader(fh):
                if r[0] != "date":
                    rows[r[0]] = r[1:]
    cols = [f"rf_{la}N_{lo}E" for la in LATS for lo in LONS]
    for year in range(y0, y1 + 1):
        if man.get(str(year), {}).get("extracted"):
            print(year, "already done")
            continue
        full = os.path.join(out_dir, f"ind{year}_rfp25.grd")
        body, errors = fetch(year, out_dir, existing=full)
        if body is None:
            man[str(year)] = {"status": "download failed", "errors": errors}
            json.dump(man, open(man_path, "w"), indent=1)
            continue
        nd = len(body) // (NX * NY * 4)
        v = struct.unpack(f"<{NX * NY * nd}f", body)
        sea = v[int((10 - 6.5) / 0.25) * NX + int((70 - 66.5) / 0.25)]  # Arabian Sea: must be UNDEF
        if sea != -999.0:
            raise SystemExit(f"{year}: layout check failed (sea cell {sea})")
        for d in range(nd):
            date = (datetime.date(year, 1, 1) + datetime.timedelta(d)).isoformat()
            vals = [v[index(d, la, lo)] for la in LATS for lo in LONS]
            text = [lossless(x) for x in vals]
            assert all(f32(float(t)) == x for t, x in zip(text, vals))
            rows[date] = text
        kept = year in keep
        if kept and not os.path.exists(full):
            open(full, "wb").write(body)
        man[str(year)] = dict(
            url=f"{URL} (POST rain={year})", server_filename=f"ind{year}_rfp25.grd", bytes=len(body), days=nd,
            sha256=hashlib.sha256(body).hexdigest(),
            retrieved_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            retries=errors, layout_check="sea cell = -999 ok", extracted=True, lossless=True, full_file_kept=kept)
        with open(csv_path, "w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["date"] + cols)
            for k in sorted(rows):
                w.writerow([k] + rows[k])
        json.dump(man, open(man_path, "w"), indent=1)
        print(year, nd, "days ok", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), {int(x) for x in sys.argv[4].split(",") if x})
