"""
Tests for the crop-yield pipeline (yield_data, yield_features,
validate_yield_data, train_yield_model).

ALL YIELD NUMBERS HERE ARE SYNTHETIC: the small files in fixtures/yield/ and
the series generated in temporary folders below. They exist only to check
that the code works. They are never written to data/, never used to train a
real model, and say nothing about Raichur or Sindhanur yields. Weather and
soil features are read (read-only) from the real files in data/raw/.

    python analysis/tests/test_yield_model.py -v
Training tests need numpy, scikit-learn and xgboost and are skipped without them.
"""

import csv
import importlib.util
import json
import os
import pickle
import random
import shutil
import sys
import tempfile
import unittest


def load_json(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def read_text(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import train_yield_model as tym  # noqa: E402
import validate_yield_data as vyd  # noqa: E402
import yield_data as yd  # noqa: E402
import yield_features as yf  # noqa: E402

FIX = os.path.join(HERE, "fixtures", "yield")
HAS_ML = all(importlib.util.find_spec(m) for m in ("numpy", "sklearn", "xgboost"))
WEATHER_OK = os.path.exists(os.path.join(tym.DEFAULT_WEATHER_RAW, "imd-gridded-rainfall",
                                         "sindhanur_3x3_daily_rainfall_mm.csv"))
_WEATHER = None


def weather():
    global _WEATHER
    if _WEATHER is None:
        _WEATHER = yf.load_weather(tym.DEFAULT_WEATHER_RAW)
    return _WEATHER


def fixture_series():
    files, records = yd.read_dir(FIX)
    series, dup = yd.validate(records)
    return files, series, dup


def s(series, family, crop, season):
    return series[(family, crop, season)]


def write_synthetic_des(folder, years, crops=(("Rice", "Kharif", 2000, 0.9),), seed=1, noise=60):
    """SYNTHETIC series for workflow tests only: yield = base + trend + k*(rain-500) + noise."""
    rnd = random.Random(seed)
    path = os.path.join(folder, "generated_SYNTHETIC.csv")
    with open(path, "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["State_Name", "District_Name", "Crop_Year", "Season", "Crop", "Area", "Production"])
        for crop, season, base, k in crops:
            for y in years:
                wx, _ = yf.season_weather(y, season.lower(), weather())
                yld = base + 25 * (y - 1998) + k * (wx["season_rain_mm"] - 500) + rnd.gauss(0, noise)
                w.writerow(["Karnataka", "RAICHUR", y, season, crop, 100000, round(100000 * yld / 1000, 3)])
    return path


# ======================================================== reading + validation (stdlib)

class ReadingAndCoverage(unittest.TestCase):
    def test_layouts(self):
        files, _, _ = fixture_series()
        layouts = {f["file"]: f["layout"] for f in files}
        self.assertEqual(layouts["des_small_SYNTHETIC.csv"], "DES")
        self.assertEqual(layouts["icrisat_small_SYNTHETIC.csv"], "ICRISAT")
        self.assertEqual(layouts["icrisat_irrigation_SYNTHETIC.csv"], "ICRISAT")
        self.assertIn("UNRECOGNISED", layouts["unknown_layout_SYNTHETIC.csv"])
        self.assertTrue(all(f["synthetic_name"] for f in files))

    def test_geographical_coverage(self):
        files, _, _ = fixture_series()
        c = next(f for f in files if f["file"] == "des_small_SYNTHETIC.csv")["coverage"]
        self.assertEqual(c["states"], 2)
        self.assertEqual(c["excluded_split_districts"], {"KOPPAL": 1})
        self.assertEqual(c["raichur_rows"], 13)
        self.assertEqual(set(c["raichur_name_variants"]), {"RAICHUR", "Raichur"})
        self.assertEqual(c["level"], "district")
        ic = next(f for f in files if f["file"] == "icrisat_small_SYNTHETIC.csv")["coverage"]
        self.assertEqual(ic["raichur_rows"], 2)  # Bellary excluded

    def test_missing_values_reported(self):
        files, _, _ = fixture_series()
        des = next(f for f in files if f["file"] == "des_small_SYNTHETIC.csv")
        self.assertEqual(des["missing_in_raichur_records"], {"production_t": 1})
        irr = next(f for f in files if f["file"] == "icrisat_irrigation_SYNTHETIC.csv")
        self.assertEqual(irr["missing_in_raichur_records"], {})  # area columns absent by design

    def test_taluk_rows_never_mixed(self):
        tmp = tempfile.mkdtemp()
        try:
            with open(os.path.join(tmp, "taluk_SYNTHETIC.csv"), "w", newline="") as fh:
                w = csv.writer(fh)
                w.writerow(["State_Name", "District_Name", "Taluk_Name", "Crop_Year", "Season", "Crop", "Area", "Production"])
                w.writerow(["Karnataka", "RAICHUR", "Sindhanur", 2010, "Kharif", "Rice", 1000, 3000])
                w.writerow(["Karnataka", "RAICHUR", "", 2010, "Kharif", "Rice", 100000, 300000])
            files, recs = yd.read_dir(tmp)
            self.assertEqual(files[0]["taluk_rows_skipped"], 1)
            self.assertEqual(len(recs), 1)
            self.assertIn("taluk", files[0]["coverage"]["level"])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_no_folder(self):
        self.assertEqual(yd.read_dir(os.path.join(FIX, "nope")), ([], []))


class QualityChecks(unittest.TestCase):
    def test_duplicates(self):
        _, series, dup = fixture_series()
        self.assertEqual(dup["exact_duplicates"], 1)  # rice 2010 twice: kept once
        self.assertEqual([(c["crop"], c["year"]) for c in dup["conflicts"]], [("jowar", 2009)])
        self.assertEqual(s(series, "DES", "jowar", "rabi")["excluded"]["2009"], "conflicting duplicate values")
        self.assertEqual(dup["merged_partial"], 3)  # ICRISAT irrigation merged into area/production

    def test_exclusions(self):
        _, series, _ = fixture_series()
        gn = s(series, "DES", "groundnut", "kharif")["excluded"]
        self.assertEqual(gn["2010"], "missing area or production")
        self.assertIn("zero/negative", gn["2011"])
        self.assertIn("sanity bounds", gn["2012"])
        mz = s(series, "DES", "maize", "kharif")
        self.assertEqual([v["year"] for v in mz["valid"]], [2013, 2014])  # t/ha and kg/ha both accepted
        self.assertEqual(mz["excluded"]["2015"], "reported yield != production/area")

    def test_units_and_boundary(self):
        _, series, _ = fixture_series()
        self.assertIn("UNVERIFIED", s(series, "DES", "cottonlint", "kharif")["units"])
        rice = s(series, "DES", "rice", "kharif")
        self.assertEqual(rice["units"], "ok")
        self.assertIn("boundary-change", rice["warnings"]["1997"][0])
        self.assertEqual(rice["gaps"], list(range(1998, 2002)) + list(range(2003, 2008)))

    def test_icrisat_irrigation_merge(self):
        _, series, _ = fixture_series()
        rice = {v["year"]: v for v in s(series, "ICRISAT", "rice", "total")["valid"]}
        self.assertEqual(rice[2005]["irrigated_area_ha"], 95000)
        self.assertIsNone(rice[2006]["irrigated_area_ha"])  # 120 > 110: rejected, warned
        self.assertIn("irrigated area > crop area", s(series, "ICRISAT", "rice", "total")["warnings"]["2006"][0])
        self.assertEqual(s(series, "ICRISAT", "sorghum", "total")["excluded"]["2006"], "missing area or production")

    def test_outliers_reported_not_removed(self):
        recs = [{"family": "DES", "file": "x", "row": i, "crop": "rice", "season": "kharif", "year": 2000 + i,
                 "area_ha": 1000.0, "production_t": 3000.0 + (i % 3) * 10 - (2500 if i == 6 else 0),
                 "reported_yield": None, "irrigated_area_ha": None} for i in range(12)]
        rep = yd.validate(recs)[0][("DES", "rice", "kharif")]
        self.assertEqual(rep["outliers_level"], [2006])
        self.assertIn(2006, rep["outliers_change"])
        self.assertEqual(rep["n_valid"], 12)  # kept


class Validator(unittest.TestCase):
    def setUp(self):
        self.out = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.out, ignore_errors=True)

    def test_fixtures_inspected_without_modification(self):
        before = vyd.snapshot(FIX)
        code = vyd.main(["--yield-dir", FIX, "--out", self.out])
        self.assertEqual(vyd.snapshot(FIX), before)
        self.assertEqual(code, 2)  # files found, nothing ready (tiny fixtures)
        rep = load_json(os.path.join(self.out, "yield_validation.json"))
        self.assertTrue(rep["originals_unchanged"])
        self.assertIn("README.md", rep["non_csv_files"])
        self.assertTrue(all(not x["ready_for_training"] for x in rep["series"]))
        with open(os.path.join(self.out, "yield_clean.csv"), newline="") as fh:
            rows = list(csv.DictReader(fh))
        self.assertTrue(rows and all(r["level"] == "Raichur district" for r in rows))
        self.assertIn("Originals unchanged: **yes**", read_text(os.path.join(self.out, "yield_validation.md")))

    def test_no_files(self):
        self.assertEqual(vyd.main(["--yield-dir", os.path.join(self.out, "none"), "--out", self.out]), 1)


# ======================================================== features + gate

@unittest.skipUnless(WEATHER_OK, "IMD weather files not present")
class Features(unittest.TestCase):
    def test_season_weather_against_manual_sum(self):
        w = weather()
        wx, why = yf.season_weather(2010, "kharif", w)
        self.assertEqual(why, "")
        days = [f"2010-{m:02d}-{d:02d}" for m, n in ((6, 30), (7, 31), (8, 31), (9, 30), (10, 31)) for d in range(1, n + 1)]
        self.assertAlmostEqual(wx["season_rain_mm"], sum(w["rain"][d] for d in days), places=2)
        self.assertEqual(wx["heat_days_tmax_ge_35"], sum(w["tmax"][d] >= 35 for d in days))
        self.assertIsNone(yf.season_weather(2025, "rabi", w)[0])  # needs 2026 weather

    def test_flagged_year_and_constant_soil(self):
        _, series, _ = fixture_series()
        rows, excl = yf.build_rows(s(series, "DES", "rice", "kharif"), weather(), yf.load_soil(tym.DEFAULT_WEATHER_RAW))
        self.assertIn("flagged year", excl["2002"])
        table = yf.availability(rows)
        self.assertIn("constant", table["soil_ph_0_30cm"]["reason"])
        self.assertEqual(table["irrigated_share"]["reason"], "not in data")  # DES has no irrigation
        self.assertTrue(table["season_rain_mm"]["available"])

    def test_fixed_priority_selection_and_cap(self):
        _, series, _ = fixture_series()
        rows, _ = yf.build_rows(s(series, "DES", "rice", "kharif"), weather(), {})
        chosen, kept, _, dropped = yf.select_features(rows, max_features=2)
        self.assertEqual(chosen, ["season_rain_mm", "longest_dry_spell_days"])
        self.assertEqual(dropped, 0)
        self.assertEqual([tym.feature_cap(n) for n in (10, 20, 25, 35, 100)], [1, 1, 2, 3, 4])
        with self.assertRaises(ValueError):
            yf.select_features(rows, requested=["made_up_feature"])

    def test_gate(self):
        _, series, _ = fixture_series()
        rep = s(series, "DES", "rice", "kharif")
        rows, _ = yf.build_rows(rep, weather(), {})
        self.assertTrue(any("usable years" in r for r in tym.gate(rep, rows, ["season_rain_mm"])))
        cot = s(series, "DES", "cottonlint", "kharif")
        self.assertTrue(any("units" in r for r in tym.gate(cot, [], ["season_rain_mm"])))
        self.assertTrue(any("no available feature" in r for r in tym.gate(rep, rows, [])))


# ======================================================== training workflow (synthetic, temp only)

@unittest.skipUnless(HAS_ML and WEATHER_OK, "numpy/scikit-learn/xgboost or weather not available")
class Workflow(unittest.TestCase):
    YEARS = [y for y in range(1993, 2025) if y not in (2002, 2003)]

    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def rows(self, crops=(("Rice", "Kharif", 2000, 0.9),)):
        write_synthetic_des(self.tmp, self.YEARS, crops)
        _, _, prepared = tym.prepare(self.tmp, tym.DEFAULT_WEATHER_RAW)
        return prepared

    def test_chronological_split(self):
        rows = self.rows()[0]["rows"]
        dev, test, folds = tym.chronological_split(rows)
        self.assertEqual(test, self.YEARS[-5:])
        self.assertLess(max(dev), min(test))
        for train_years, val_year in folds:
            self.assertLess(max(train_years), val_year)
            self.assertNotIn(val_year, test)
        self.assertEqual(len(train_years), len(dev) - 1)

    def test_no_lookahead(self):
        rows = self.rows()[0]["rows"]
        feats = ["season_rain_mm"]
        dev, test, folds = tym.chronological_split(rows)
        r1, _ = tym.evaluate(rows, feats, False)
        # change every TEST-year target: validation (and therefore model choice) must not move
        changed = [dict(r, yield_kg_ha=r["yield_kg_ha"] * 3) if r["year"] in test else r for r in rows]
        r2, _ = tym.evaluate(changed, feats, False)
        self.assertEqual(r1["validation"], r2["validation"])
        self.assertEqual(r1["selected_model"], r2["selected_model"])
        # a validation fold must not see later years
        k = folds[2][1]
        later = [dict(r, yield_kg_ha=r["yield_kg_ha"] + 999) if r["year"] > k else r for r in rows]
        tr = [r for r in rows if r["year"] in set(folds[2][0])]
        va = [r for r in rows if r["year"] == k]
        tr2 = [r for r in later if r["year"] in set(folds[2][0])]
        va2 = [r for r in later if r["year"] == k]
        for name in ("trend_baseline", "ridge"):
            p1 = tym.predict_split(tr, va, feats, False, name, {"alpha": 1.0} if name == "ridge" else None)[0]
            p2 = tym.predict_split(tr2, va2, feats, False, name, {"alpha": 1.0} if name == "ridge" else None)[0]
            self.assertEqual(p1, p2)

    def test_pooled_split_by_year(self):
        prepared = self.rows((("Rice", "Kharif", 2000, 0.9), ("Jowar", "Kharif", 900, 0.4)))
        rows = [r for p in prepared for r in p["rows"]]
        dev, test, _ = tym.chronological_split(rows)
        for y in test:
            self.assertEqual(len([r for r in rows if r["year"] == y]), 2)  # both crops on the test side
        d = tym.Design(["season_rain_mm"], pooled=True).fit([r for r in rows if r["year"] in set(dev)])
        self.assertEqual(d.feature_names(), ["season_rain_mm", "crop=jowar", "crop=rice", "season=kharif"])
        self.assertEqual(len(d.trend), 2)

    def test_end_to_end_test_mode(self):
        self.rows()
        out = os.path.join(self.tmp, "out")
        code = tym.run(self.tmp, tym.DEFAULT_WEATHER_RAW, out, _test_mode=True)
        self.assertEqual(code, 0)
        summary = load_json(os.path.join(out, "yield_training_summary.json"))
        r = summary["results"][0]
        self.assertEqual(r["label"], tym.TEST_LABEL)
        for part in ("validation", "test"):
            for name in (*tym.BASELINES, *tym.GRIDS):
                self.assertEqual(set(r[part][name]), {"mae", "rmse", "r2", "n"})
        self.assertEqual(r["split"]["test_years"], self.YEARS[-5:])
        self.assertIn(r["selected_model"], r["beats_trend_baseline_on_validation"])
        with open(os.path.join(out, "models", r["saved_model"]), "rb") as fh:
            bundle = pickle.load(fh)
        self.assertEqual(bundle["label"], tym.TEST_LABEL)
        self.assertEqual(bundle["features"], r["features"])
        meta = load_json(os.path.join(out, "models", r["saved_model"].replace(".pkl", ".json")))
        self.assertIn("scikit-learn", meta["versions"])
        self.assertEqual(meta["inputs"][0]["file"], "generated_SYNTHETIC.csv")

    def test_real_mode_refuses_synthetic(self):
        self.rows()
        out = os.path.join(self.tmp, "out")
        self.assertEqual(tym.main(["--yield-dir", self.tmp, "--out", out]), 4)
        self.assertFalse(os.path.exists(os.path.join(out, "models")))
        self.assertEqual(tym.main(["--yield-dir", FIX, "--out", out]), 4)

    def test_test_mode_never_writes_into_data(self):
        self.rows()
        with self.assertRaises(RuntimeError):
            tym.run(self.tmp, tym.DEFAULT_WEATHER_RAW, os.path.join(tym.ROOT, "data", "derived", "x"), _test_mode=True)


if __name__ == "__main__":
    unittest.main()
