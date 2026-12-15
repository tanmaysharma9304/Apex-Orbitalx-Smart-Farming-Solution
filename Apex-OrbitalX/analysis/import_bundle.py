"""
Copy a prepared dataset bundle (folder or ZIP) into data/raw/ safely.

    python analysis/import_bundle.py SOURCE            # dry run: shows the plan
    python analysis/import_bundle.py SOURCE --apply    # copies

Safety rules:
  - the source is only read, and is hashed before and after;
  - an empty, damaged or suspicious ZIP is refused before anything is extracted;
  - an existing file is NEVER overwritten: identical = skipped, different = the
    whole import is refused before any copy;
  - every copy is verified by SHA-256;
  - only CSVs with a recognised header (bundle_data.SCHEMAS), crop reports from
    the DES portal (des_report, saved as .xls) and README files are copied.
    Everything else is listed, not copied.

Exit codes: 0 done (or dry run OK), 1 refused or failed.
"""

from __future__ import annotations

import argparse
import csv
import datetime
import hashlib
import io
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bundle_data as bd  # noqa: E402
import des_report  # noqa: E402

DEFAULT_RAW = os.path.join(bd.ROOT, "data", "raw")
MAX_TOTAL_BYTES = 200 * 1024 * 1024     # far above any expected bundle; stops ZIP bombs


class Refused(Exception):
    pass


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_zip(path):
    """{name: bytes}. Raises Refused if the ZIP is empty, damaged or unsafe. Writes nothing."""
    if not zipfile.is_zipfile(path):
        raise Refused("not a valid ZIP file (incomplete download?)")
    with zipfile.ZipFile(path) as z:
        infos = [i for i in z.infolist() if not i.is_dir()]
        if not infos or not any(i.file_size for i in infos):
            raise Refused(f"the ZIP is EMPTY ({os.path.getsize(path)} bytes, no file inside): download it again")
        for i in infos:
            parts = i.filename.replace("\\", "/").split("/")
            if parts[0] == "" or ":" in parts[0] or ".." in parts:
                raise Refused(f"unsafe path in ZIP: {i.filename}")
        if sum(i.file_size for i in infos) > MAX_TOTAL_BYTES:
            raise Refused("ZIP content is larger than expected")
        bad = z.testzip()
        if bad:
            raise Refused(f"damaged file in ZIP: {bad}")
        return {i.filename.replace("\\", "/"): z.read(i) for i in infos}


def read_folder(path):
    out = {}
    for d, _, files in os.walk(path):
        for f in files:
            p = os.path.join(d, f)
            with open(p, "rb") as fh:
                out[os.path.relpath(p, path).replace("\\", "/")] = fh.read()
    if not any(out.values()):
        raise Refused("the source folder has no data files")
    return out


def read_source(path):
    if os.path.isdir(path):
        return read_folder(path)
    if os.path.isfile(path):
        return read_zip(path)
    raise Refused("source not found")


def destination(name, data):
    """Relative path in data/raw/, or None when the file is not recognised."""
    base = name.rsplit("/", 1)[-1]
    if base.lower().endswith(".md"):
        return f"team-bundle/{base}"
    if base.lower().endswith(".xls"):
        try:
            des_report.parse(data)
        except (des_report.ReportError, UnicodeDecodeError):
            return None
        return f"crop-yield/{base}"
    if not base.lower().endswith(".csv"):
        return None
    header = next(csv.reader(io.StringIO(data.decode("utf-8-sig", errors="replace"))), [])
    kind = bd.detect_kind(header)
    return f"{bd.SCHEMAS[kind][1]}/{base}" if kind else None


def plan(files, raw):
    """Returns (copies, already present, not copied). Raises Refused on any conflict."""
    copies, present, skipped, seen = [], [], [], {}
    for name, data in sorted(files.items()):
        rel = destination(name, data)
        if rel is None:
            skipped.append(name)
            continue
        if rel.lower() in seen:
            raise Refused(f"two source files would become {rel}: {seen[rel.lower()]} and {name}")
        seen[rel.lower()] = name
        target = os.path.join(raw, *rel.split("/"))
        if os.path.exists(target):
            with open(target, "rb") as fh:
                if digest(fh.read()) != digest(data):
                    raise Refused(f"{rel} already exists with DIFFERENT content; nothing was copied")
            present.append((name, rel))
        else:
            copies.append((name, rel))
    if not copies and not present:
        raise Refused("no recognised dataset in the source")
    return copies, present, skipped


def copy_new(files, copies, raw):
    records = []
    for name, rel in copies:
        target = os.path.join(raw, *rel.split("/"))
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "xb") as fh:       # "x": fails rather than overwrite
            fh.write(files[name])
        with open(target, "rb") as fh:
            got = digest(fh.read())
        if got != digest(files[name]):
            raise Refused(f"copy verification failed for {rel}")
        records.append({"file": rel, "copied_from": name, "bytes": len(files[name]), "sha256": got})
    return records


def write_manifest(records, source, raw):
    """One new manifest file per import; earlier manifests are never rewritten."""
    now = datetime.datetime.now(datetime.timezone.utc)
    folder = os.path.join(raw, "team-bundle")
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"IMPORT_{now:%Y%m%dT%H%M%S_%f}Z.json")
    with open(path, "x", encoding="utf-8") as fh:
        json.dump({"imported_utc": now.isoformat(timespec="seconds"), "source": os.path.basename(os.path.normpath(source)),
                   "note": "Prepared by the project team from third-party sources; byte-identical copies.",
                   "files": records}, fh, indent=1)
    return path


def run(source, raw=DEFAULT_RAW, apply=False):
    files = read_source(source)
    copies, present, skipped = plan(files, raw)
    for name, rel in copies:
        print(f"  {'copy' if apply else 'would copy'}: {name} -> {rel}")
    for name, rel in present:
        print(f"  already present, identical: {rel}")
    for name in skipped:
        print(f"  not copied (not a recognised dataset): {name}")
    if apply and copies:
        records = copy_new(files, copies, raw)
        if {n: digest(d) for n, d in read_source(source).items()} != {n: digest(d) for n, d in files.items()}:
            raise Refused("the source changed during the import")
        print(f"  manifest: {write_manifest(records, source, raw)}")
    print(f"{'Copied' if apply else 'DRY RUN, would copy'} {len(copies)} | already present {len(present)} | not copied {len(skipped)}")
    return copies, present, skipped


def main(argv=None):
    ap = argparse.ArgumentParser(description="Copy a dataset bundle into data/raw/ without overwriting anything.")
    ap.add_argument("source", help="folder or ZIP")
    ap.add_argument("--raw", default=DEFAULT_RAW)
    ap.add_argument("--apply", action="store_true", help="copy (default is a dry run)")
    a = ap.parse_args(argv)
    try:
        run(a.source, a.raw, a.apply)
    except Refused as e:
        print(f"REFUSED: {e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
