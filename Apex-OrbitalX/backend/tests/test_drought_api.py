"""
Phase 3 Step 5 tests: GET /api/drought/spi (provisional SPI, read-only).

Run from the backend folder (needs backend/.env, like the app itself):
    .venv/Scripts/python.exe tests/test_drought_api.py -v

Uses synthetic SPI files in a temporary folder; the real derived file is
checked too when it exists. No database access: the login dependency is
replaced by a fake farmer for the authorised tests.
"""

import csv
import json
import os
import shutil
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import drought  # noqa: E402
import main  # noqa: E402
from models import Farmer  # noqa: E402
from security import get_current_farmer  # noqa: E402

URL = "/api/drought/spi"
STATUS = "PROVISIONAL / EXPERIMENTAL — NOT VALIDATED FOR FARMER WARNINGS"


def make_rows(years=(2000, 2001, 2002, 2003)):
    rows = []
    for y in years:
        for m in range(1, 13):
            suspect = y in (2002, 2003)
            note = "spi_3: window includes suspect year" if suspect else ""
            spi = round(-1.7 if (y == 2001 and m in (8, 9)) else 0.2, 3)
            rows.append({
                "year": y, "month": m, "status": "PROVISIONAL/EXPERIMENTAL", "rain_1m_mm": "12.5",
                "spi_1": "" if m in (1, 2) else spi, "category_1": "" if m in (1, 2) else drought_cat(spi),
                "companion_3x3_spi_1": "" if m in (1, 2) else spi, "agreement_1": "n/a" if m in (1, 2) else "agree",
                "spi_3": spi, "category_3": drought_cat(spi), "companion_3x3_spi_3": 0.1,
                "agreement_3": "UNCERTAIN (series disagree)" if spi < -1 else "agree",
                "spi_6": spi, "category_6": drought_cat(spi), "companion_3x3_spi_6": spi, "agreement_6": "agree",
                "quality_notes": note,
            })
    return rows


def drought_cat(v):
    return "severe drought" if v <= -1.5 else "near normal"


META = {
    "status": "PROVISIONAL / EXPERIMENTAL - not validated",
    "coverage": {"first_month": "2000-01", "last_month": "2003-12", "last_observation_date": "2003-12-31",
                 "complete_months": 48, "incomplete_months_primary": []},
    "flags": {"2002": "annual total 0.37x neighbours", "2003": "annual total 0.45x neighbours"},
    "months_passing_gates_primary": {"spi_1": list(range(3, 13)), "spi_3": list(range(1, 13)),
                                     "spi_6": list(range(1, 13))},
    "agreement_with_companion": {"spi_3": {"values": 48, "uncertain": 2, "flagged": 24}},
}


def write_files(folder, rows=None, meta=None, columns=None):
    rows = make_rows() if rows is None else rows
    columns = columns or drought.REQUIRED_COLUMNS
    with (Path(folder) / drought.CSV_NAME).open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=columns, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    (Path(folder) / drought.META_NAME).write_text(json.dumps(META if meta is None else meta), encoding="utf-8")


class DroughtApi(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = main.drought_service
        main.drought_service = drought.DroughtIndexService(self.tmp)
        self.client = TestClient(main.app)
        main.app.dependency_overrides[get_current_farmer] = lambda: Farmer(
            farmer_id=1, full_name="Test", phone="9000000001")

    def tearDown(self):
        main.app.dependency_overrides.clear()
        main.drought_service = self.saved
        shutil.rmtree(self.tmp, ignore_errors=True)

    def get(self):
        return self.client.get(URL)

    def assert_unavailable(self):
        r = self.get()
        self.assertEqual(r.status_code, 503)
        self.assertEqual(r.json()["detail"], drought.UNAVAILABLE)
        self.assertIn("Retry-After", r.headers)
        self.assertNotIn(self.tmp, r.text)
        self.assertNotIn(".csv", r.text)
        return r

    # --- auth (real dependency) ---
    def test_requires_login(self):
        write_files(self.tmp)
        main.app.dependency_overrides.clear()
        self.assertEqual(self.get().status_code, 401)
        r = self.client.get(URL, headers={"Authorization": "Bearer abc.def.ghi"})
        self.assertEqual(r.status_code, 401)

    # --- success ---
    def test_shape_and_labels(self):
        write_files(self.tmp)
        r = self.get()
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.headers["cache-control"].startswith("private"))
        b = r.json()
        self.assertEqual(b["status"], STATUS)
        self.assertIn("not a machine-learning prediction", b["method"])
        self.assertIn("not a forecast", b["method"])
        self.assertIs(b["validated"], False)
        self.assertIs(b["forFarmerWarnings"], False)
        self.assertEqual(b["location"]["taluk"], "Sindhanur")
        self.assertEqual(b["coverage"]["lastObservationDate"], "2003-12-31")
        self.assertEqual(b["coverage"]["firstMonth"], "2000-01")
        self.assertEqual(len(b["series"]), 48)
        m = b["series"][0]
        self.assertEqual(set(m), {"month", "rainMm", "spi1", "spi3", "spi6", "category1", "category3",
                                  "category6", "companion1", "companion3", "companion6", "agreement1",
                                  "agreement3", "agreement6", "suspect", "notes"})
        self.assertIsNone(m["spi1"])  # missing value stays missing (not filled in)
        self.assertEqual(b["monthsWithValues"]["spi1"], list(range(3, 13)))

    def test_flagged_years_and_warnings(self):
        write_files(self.tmp)
        b = self.get().json()
        self.assertEqual([f["year"] for f in b["flaggedYears"]], [2002, 2003])
        self.assertTrue(any(w.startswith("2002:") for w in b["warnings"]))
        self.assertTrue(any("not a forecast" in w.lower() for w in b["warnings"]))
        suspect = {s["month"][:4] for s in b["series"] if s["suspect"]}
        self.assertEqual(suspect, {"2002", "2003"})
        # flagged values are kept, not removed or changed
        self.assertEqual(b["series"][24]["spi3"], 0.2)

    def test_values_passed_through_unchanged(self):
        write_files(self.tmp)
        b = self.get().json()
        aug = next(s for s in b["series"] if s["month"] == "2001-08")
        self.assertEqual(aug["spi3"], -1.7)
        self.assertEqual(aug["category3"], "severe drought")
        self.assertEqual(aug["agreement3"], "UNCERTAIN (series disagree)")
        self.assertEqual(aug["rainMm"], 12.5)

    def test_no_parameters_accepted_for_location(self):
        write_files(self.tmp)
        b = self.client.get(URL, params={"lat": 12.9, "taluk": "Bengaluru"}).json()
        self.assertEqual(b["location"]["taluk"], "Sindhanur")

    # --- failures -> 503 with a generic message ---
    def test_missing_files(self):
        self.assert_unavailable()

    def test_wrong_columns(self):
        write_files(self.tmp, columns=drought.REQUIRED_COLUMNS[:-1])
        self.assert_unavailable()

    def test_not_provisional(self):
        write_files(self.tmp, meta={**META, "status": "VALIDATED"})
        self.assert_unavailable()

    def test_implausible_spi(self):
        rows = make_rows()
        rows[5]["spi_3"] = 9.0
        write_files(self.tmp, rows=rows)
        self.assert_unavailable()

    def test_non_numeric_values(self):
        rows = make_rows()
        rows[7]["rain_1m_mm"] = "abc"
        write_files(self.tmp, rows=rows)
        self.assert_unavailable()

    def test_row_not_labelled(self):
        rows = make_rows()
        rows[3]["status"] = "FINAL"
        write_files(self.tmp, rows=rows)
        self.assert_unavailable()

    def test_duplicate_month(self):
        rows = make_rows()
        rows.append(dict(rows[-1]))
        write_files(self.tmp, rows=rows)
        self.assert_unavailable()

    def test_empty_and_corrupt_meta(self):
        write_files(self.tmp, rows=[])
        self.assert_unavailable()
        write_files(self.tmp)
        (Path(self.tmp) / drought.META_NAME).write_text("{not json", encoding="utf-8")
        self.assert_unavailable()
        write_files(self.tmp, meta={**META, "flags": {"abc": "x"}})
        self.assert_unavailable()

    # --- caching ---
    def test_reload_when_file_changes(self):
        write_files(self.tmp)
        self.assertEqual(len(self.get().json()["series"]), 48)
        write_files(self.tmp, rows=make_rows(years=(2000, 2001)))
        later = time.time() + 5
        for name in (drought.CSV_NAME, drought.META_NAME):
            os.utime(Path(self.tmp) / name, (later, later))
        self.assertEqual(len(self.get().json()["series"]), 24)
        # a broken update is not served from the old cache
        write_files(self.tmp, meta={**META, "status": "x"})
        os.utime(Path(self.tmp) / drought.META_NAME, (later + 5, later + 5))
        self.assert_unavailable()


@unittest.skipUnless((drought.DATA_DIR / drought.CSV_NAME).exists(), "derived SPI file not generated")
class RealDerivedFile(unittest.TestCase):
    def test_real_file(self):
        idx = drought.DroughtIndexService().get()
        self.assertEqual(idx.status, STATUS)
        self.assertEqual(idx.coverage.first_month, "1991-01")
        self.assertEqual(idx.coverage.last_observation_date, "2025-12-31")
        self.assertEqual(len(idx.series), 420)
        self.assertEqual([f.year for f in idx.flagged_years], [2002, 2003])
        self.assertEqual(idx.location.taluk, "Sindhanur")


if __name__ == "__main__":
    unittest.main()
