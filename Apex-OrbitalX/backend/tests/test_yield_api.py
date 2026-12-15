"""
Tests for GET /api/yield/baseline (Raichur district historical averages).

Run from the backend folder (needs backend/.env, like the app itself):
    .venv/Scripts/python.exe tests/test_yield_api.py -v

Invented numbers are used only in temporary files. The real derived file is
checked too when it exists. No database access: the login dependency is
replaced by a fake farmer for the authorised tests.
"""

import copy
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

import crop_yield  # noqa: E402
import main  # noqa: E402
from models import Farmer  # noqa: E402
from security import get_current_farmer  # noqa: E402

URL = "/api/yield/baseline"
LABEL = "Raichur district historical proxy — not Sindhanur-specific"


def series(crop="Rice", season="Kharif", n=4, unit="tonnes", **over):
    s = {"label": LABEL, "crop": crop, "season": season, "yield_unit": f"{unit}/hectare", "production_unit": unit,
         "n_years": n, "years_used": [f"{2014 + i}-{15 + i}" for i in range(n)], "years_without_data": [],
         "mean": 3.0, "median": 2.5, "min": 2.0, "max": 5.0, "std_dev": 1.0 if n > 1 else None, "median_area_ha": 50_000.0}
    return {**s, **over}


DEFAULT = (series(), series(season="Rabi", n=1), series("Ragi"), series("Cotton(lint)", unit="bales"),
           series("Other Rabi pulses", "Rabi"))


class YieldApi(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.path = Path(self.tmp) / "baseline.json"
        self.saved = main.yield_baseline_service
        main.yield_baseline_service = crop_yield.YieldBaselineService(self.path)
        self.client = TestClient(main.app)
        main.app.dependency_overrides[get_current_farmer] = lambda: Farmer(
            farmer_id=1, full_name="Test", phone="9000000001")

    def tearDown(self):
        main.app.dependency_overrides.clear()
        main.yield_baseline_service = self.saved
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, *rows, label=LABEL):
        self.path.write_text(json.dumps({"label": label, "series": copy.deepcopy(rows or DEFAULT)}), encoding="utf-8")

    def get(self, **params):
        return self.client.get(URL, params=params)

    def crop(self, crop_id, **params):
        return next(c for c in self.get(**params).json()["crops"] if c["id"] == crop_id)

    # --- login (real dependency) ---
    def test_requires_login(self):
        self.write()
        main.app.dependency_overrides.clear()
        for headers in ({}, {"Authorization": "Bearer abc.def.ghi"}):
            r = self.client.get(URL, params={"area": 1}, headers=headers)
            self.assertEqual(r.status_code, 401)
            self.assertNotIn("crops", r.text)

    # --- content ---
    def test_labels_and_source(self):
        self.write()
        r = self.get()
        b = r.json()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.headers["cache-control"], "private, no-cache")    # new records must show at once
        self.assertEqual(b["label"], LABEL)
        self.assertIn("Not a machine-learning prediction", b["method"])
        self.assertIn("not been confirmed", b["source"]["reusePermission"])
        self.assertIn("Government of India", b["source"]["attribution"])
        self.assertNotIn(self.tmp, r.text)

    def test_only_the_three_crops_in_scope(self):
        self.write()
        r = self.get(area=1)
        self.assertEqual([(c["id"], c["name"], c["available"]) for c in r.json()["crops"]],
                         [("paddy", "Rice (Paddy)", True), ("wheat", "Wheat", False), ("sugarcane", "Sugarcane", False)])
        for other in ("Ragi", "Cotton", "pulses", "bales"):
            self.assertNotIn(other, r.text)

    def test_rice_keeps_dataset_terms_and_units(self):
        self.write()
        c = self.crop("paddy")
        self.assertEqual(c["datasetCrop"], "Rice")
        self.assertIn(crop_yield.NOTE_RICE, c["seasons"][0]["notes"])
        b = self.get().json()
        self.assertEqual((b["yieldUnit"], b["productionUnit"]), ("tonnes/hectare", "tonnes"))

    def test_statistics_and_observations(self):
        self.write()
        s = self.crop("paddy")["seasons"][0]
        self.assertEqual(s["statistics"], {"mean": 3.0, "median": 2.5, "min": 2.0, "max": 5.0, "stdDev": 1.0})
        self.assertEqual((s["observations"], s["firstYear"], s["lastYear"]), (4, "2014-15", "2017-18"))
        self.assertEqual(s["years"], ["2014-15", "2015-16", "2016-17", "2017-18"])
        self.assertIsNone(s["production"])

    def test_gap_in_the_years_is_shown_not_filled(self):
        used = ["2014-15", "2015-16", "2017-18"]
        self.write(series(n=3, years_used=used, years_without_data=["2016-17"]))
        s = self.crop("paddy")["seasons"][0]
        self.assertEqual((s["years"], s["yearsWithoutData"], s["observations"]), (used, ["2016-17"], 3))

    def test_farm_note_names_every_factor(self):
        for word in ("irrigation", "soil", "variety", "weather", "pests", "management"):
            self.assertIn(word, crop_yield.NOTE_FARM)

    def test_unavailable_crops_have_no_numbers(self):
        self.write()
        for crop_id in ("wheat", "sugarcane"):
            c = self.crop(crop_id, area=5)
            self.assertEqual((c["available"], c["seasons"]), (False, []))

    def test_missing_season_is_not_replaced_by_another(self):
        self.write(series(), series("Ragi", "Rabi"))
        self.assertEqual([s["season"] for s in self.crop("paddy", area=5)["seasons"]], ["Kharif"])

    def test_crop_becomes_available_only_with_records(self):
        self.write(series(), series("Wheat", "Rabi", n=2), series("Sugarcane", "Whole Year", n=3, mean=90, median=90, min=80, max=100))
        self.assertFalse(self.crop("wheat")["available"])
        self.assertTrue(self.crop("sugarcane")["available"])

    def test_wheat_rabi_next_to_rice_kharif(self):
        self.write(series(), series("Wheat", "Rabi", n=8, mean=0.8, median=0.9, min=0.4, max=1.3, median_area_ha=150.0))
        crops = {c["id"]: c for c in self.get(area=2, unit="hectares").json()["crops"]}
        self.assertEqual({k: c["available"] for k, c in crops.items()}, {"paddy": True, "wheat": True, "sugarcane": False})
        wheat, = crops["wheat"]["seasons"]
        self.assertEqual((wheat["season"], wheat["observations"]), ("Rabi", 8))
        self.assertEqual(wheat["production"], {"atMean": 1.6, "atMedian": 1.8, "atMin": 0.8, "atMax": 2.6})
        self.assertEqual(crops["paddy"]["seasons"][0]["production"]["atMean"], 6.0)
        # the small-crop warning and the Rice note each stay with their own crop
        self.assertIn(crop_yield.NOTE_SMALL, wheat["notes"])
        self.assertNotIn(crop_yield.NOTE_RICE, wheat["notes"])
        self.assertNotIn(crop_yield.NOTE_SMALL, crops["paddy"]["seasons"][0]["notes"])

    def test_too_few_years_gives_no_statistics_or_estimate(self):
        self.write()
        s = self.crop("paddy", area=10)["seasons"][1]
        self.assertEqual((s["season"], s["observations"]), ("Rabi", 1))
        self.assertIsNone(s["statistics"])
        self.assertIsNone(s["production"])

    # --- production ---
    def test_production_for_area(self):
        self.write()
        p = self.crop("paddy", area=10, unit="hectares")["seasons"][0]["production"]
        self.assertEqual(p, {"atMean": 30.0, "atMedian": 25.0, "atMin": 20.0, "atMax": 50.0})
        r = self.get(area=10).json()       # default unit: acres, as elsewhere in the app
        self.assertEqual(r["area"], {"value": 10.0, "unit": "acres", "hectares": 10 * 0.404685642})
        self.assertAlmostEqual(r["crops"][0]["seasons"][0]["production"]["atMean"], 12.14056926, places=9)
        self.assertIsNone(self.get().json()["area"])    # an estimate never leaks into the cached baseline

    def test_acres_and_hectares_agree(self):
        self.write()
        self.assertEqual(crop_yield.HECTARES_PER, {"hectares": 1.0, "acres": 0.404685642})
        self.assertEqual(self.get(area=2, unit="hectares").json()["area"]["hectares"], 2.0)
        acres = self.crop("paddy", area=1, unit="acres")["seasons"][0]["production"]
        hectares = self.crop("paddy", area=0.404685642, unit="hectares")["seasons"][0]["production"]
        for k in acres:
            self.assertAlmostEqual(acres[k], hectares[k], places=12)

    def test_bad_input(self):
        self.write()
        for area in (0, -1, "", "abc", "nan", "inf", crop_yield.MAX_AREA + 1):
            self.assertEqual(self.get(area=area).status_code, 422, area)
        self.assertEqual(self.get(area=1, unit="guntas").status_code, 422)

    # --- failures -> 503 with a generic message ---
    def assert_unavailable(self, why=""):
        r = self.get()
        self.assertEqual(r.status_code, 503, why)
        self.assertEqual(r.json()["detail"], crop_yield.UNAVAILABLE)
        self.assertIn("Retry-After", r.headers)
        self.assertNotIn(self.tmp, r.text)

    def test_missing_or_corrupt_file(self):
        self.assert_unavailable()
        for text in ("{not json", "[]", "{}", '{"label": null, "series": 3}'):
            self.path.write_text(text, encoding="utf-8")
            self.assert_unavailable(text)

    def test_invalid_content(self):
        bad = {"unit": series(unit="bales"), "count": series(n_years=9), "order": series(mean=9.0), "nan": series(mean=float("nan")),
               "negative": series(min=-1), "huge": series(max=4000.0), "text": series(mean="3"), "label": series(label="Sindhanur yield"),
               "missing": series(std_dev=None), "area": series(median_area_ha=0), "years": series(years_used=["2014", "2015", "2016", "2017"])}
        for why, row in bad.items():
            self.write(row)
            self.assert_unavailable(why)
        self.write(series(), series())
        self.assert_unavailable("duplicate season")
        self.write(label="Sindhanur yield prediction")
        self.assert_unavailable("label")

    def test_reload_when_file_changes(self):
        self.write()
        self.assertTrue(self.crop("paddy")["available"])
        self.write(series("Ragi"))
        later = time.time() + 5
        os.utime(self.path, (later, later))
        self.assertFalse(self.crop("paddy")["available"])


@unittest.skipUnless(crop_yield.DATA_FILE.exists(), "derived baseline file not generated")
class RealDerivedFile(unittest.TestCase):
    def test_matches_the_offline_calculation(self):
        sys.path.insert(0, str(crop_yield.BACKEND_DIR.parent / "analysis"))
        import yield_baseline as offline
        self.assertEqual(offline.LABEL, crop_yield.LABEL)
        self.assertEqual(offline.HECTARES_PER, crop_yield.HECTARES_PER)
        self.assertEqual(offline.SMALL_AREA_HA, crop_yield.SMALL_AREA_HA)
        self.assertEqual(offline.MIN_YEARS_FOR_ESTIMATE, crop_yield.MIN_YEARS_FOR_ESTIMATE)
        b = crop_yield.YieldBaselineService().get(2.5, "acres")
        self.assertEqual([c.available for c in b.crops], [True, os.path.exists(offline.WHEAT_FILE), False])
        kharif = next(s for s in b.crops[0].seasons if s.season == "Kharif")
        self.assertEqual(kharif.observations, 9)
        if os.path.exists(offline.DEFAULT_FILE):
            e = offline.estimate("Rice", "Kharif", 2.5, "acres")
            self.assertAlmostEqual(kharif.production.at_mean, e["production_at_mean_yield"])
            self.assertAlmostEqual(kharif.production.at_median, e["production_at_median_yield"])
            self.assertAlmostEqual(kharif.production.at_min, e["production_at_lowest_past_yield"])
            self.assertAlmostEqual(kharif.production.at_max, e["production_at_highest_past_yield"])
            self.assertEqual(kharif.years, e["yield_statistics"]["years_used"])
        if os.path.exists(offline.WHEAT_FILE):
            rabi, = b.crops[1].seasons
            e = offline.estimate("Wheat", "Rabi", 2.5, "acres")
            self.assertEqual((rabi.season, rabi.observations, rabi.years), ("Rabi", 8, e["yield_statistics"]["years_used"]))
            self.assertAlmostEqual(rabi.production.at_mean, e["production_at_mean_yield"])
            self.assertIn(crop_yield.NOTE_SMALL, rabi.notes)


if __name__ == "__main__":
    unittest.main()
