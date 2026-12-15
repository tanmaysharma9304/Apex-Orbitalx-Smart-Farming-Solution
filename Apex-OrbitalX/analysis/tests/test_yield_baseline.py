"""
Tests for yield_baseline.py (historical averages; no machine learning).

Invented numbers are used only in temporary *_SYNTHETIC.csv files, to check the
arithmetic. RealFile reads the real Raichur file read-only and is skipped when
that git-ignored file is absent.

    python analysis/tests/test_yield_baseline.py -v
"""

import ast
import contextlib
import csv
import io
import json
import os
import shutil
import statistics
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import yield_baseline as yb  # noqa: E402
import yield_data as yd  # noqa: E402

T, B = ("tonnes", "tonnes_per_hectare"), ("bales", "bales_per_hectare")
EXACT_LABEL = "Raichur district historical proxy — not Sindhanur-specific"


def run(*args):
    with contextlib.redirect_stdout(io.StringIO()) as out, contextlib.redirect_stderr(io.StringIO()):
        code = yb.main([str(a) for a in args])
    return code, out.getvalue()


class Temp(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def file(self, *rows, name="crop_SYNTHETIC.csv", taluk="", district="Raichur"):
        """rows: (crop, season, first year, area, production, units, reported yield)"""
        path = os.path.join(self.tmp, name)
        with open(path, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(yd.PREPARED_HEADER)
            for crop, season, y, area, prod, (pu, yu), rep in rows:
                w.writerow(["Karnataka", district, taluk, crop, season, f"{y} - {y + 1}", area, prod, pu, rep, yu])
        return path

    def rice(self, *yields, start=2014):
        return [("Rice", "Kharif", start + i, 1000, y * 1000, T, y) for i, y in enumerate(yields)]


class Statistics(Temp):
    def one(self, path):
        r = yb.summary(path)
        self.assertEqual(len(r), 1)
        return r[0]

    def test_known_values(self):
        r = self.one(self.file(*self.rice(2, 4, 4, 6)))
        self.assertEqual((r["mean"], r["median"], r["min"], r["max"], r["n_years"]), (4, 4, 2, 6, 4))
        self.assertAlmostEqual(r["std_dev"], (8 / 3) ** 0.5)      # sample SD, n - 1

    def test_years_count_equally_whatever_their_area(self):
        r = self.one(self.file(("Rice", "Kharif", 2014, 1, 2, T, 2), ("Rice", "Kharif", 2015, 9999, 39996, T, 4)))
        self.assertEqual(r["mean"], 3)

    def test_seasons_and_crops_are_separate(self):
        p = self.file(*self.rice(2, 4), ("Rice", "Rabi", 2014, 10, 50, T, 5), ("Maize", "Kharif", 2014, 10, 10, T, 1))
        self.assertEqual({(r["crop"], r["season"]): r["mean"] for r in yb.summary(p)},
                         {("Rice", "Kharif"): 3, ("Rice", "Rabi"): 5, ("Maize", "Kharif"): 1})

    def test_missing_year_is_not_imputed(self):
        r = self.one(self.file(*self.rice(2), *self.rice(4, start=2016)))
        self.assertEqual((r["n_years"], r["mean"]), (2, 3))
        self.assertEqual((r["years_used"], r["years_without_data"]), (["2014-15", "2016-17"], ["2015-16"]))

    def test_invalid_years_are_listed_not_used(self):
        K = ("Rice", "Kharif")
        r = self.one(self.file(*self.rice(3), (*K, 2015, "", 5, T, 3), (*K, 2016, 10, "", T, 3), (*K, 2017, 0, 5, T, 3),
                               (*K, 2018, 10, 0, T, 0), (*K, 2019, 10, 30, T, 9), (*K, 2020, 10, 500, T, 50),
                               (*K, 2021, 10, 30, T, 3), (*K, 2021, 10, 40, T, 4), (*K, 2022, 10, 30, T, 3), (*K, 2022, 10, 30, T, 3)))
        self.assertEqual(r["years_used"], ["2014-15", "2022-23"])         # identical duplicate counted once
        self.assertEqual(sorted(r["years_excluded"]), [yb.crop_year(y) for y in range(2015, 2022)])
        self.assertIn("conflicting", r["years_excluded"]["2021-22"])

    def test_single_year_has_no_standard_deviation(self):
        r = self.one(self.file(*self.rice(3)))
        self.assertIsNone(r["std_dev"])
        self.assertTrue(any("unknown" in n for n in r["uncertainty"]))

    def test_other_places_are_ignored(self):
        for k in ({"taluk": "Sindhanur"}, {"district": "Koppal"}):
            with self.assertRaises(yb.BaselineError):
                yb.summary(self.file(*self.rice(3), **k))


class Units(Temp):
    def test_cotton_stays_in_bales(self):
        p = self.file(*[("Cotton(lint)", "Kharif", 2014 + i, 100, 100 * y, B, y) for i, y in enumerate((1, 2, 3))])
        e = yb.estimate("Cotton(lint)", "Kharif", 2, path=p)
        self.assertEqual((e["production_unit"], e["production_at_mean_yield"]), ("bales", 4))
        self.assertEqual(e["yield_statistics"]["yield_unit"], "bales/hectare")
        self.assertIn(yb.COTTON_NOTE, e["uncertainty"])

    def test_mixed_or_mismatched_units_are_refused(self):
        row = ("Cotton(lint)", "Kharif", 2014, 100, 200)
        for rows in ([(*row, T, 2), ("Cotton(lint)", "Kharif", 2015, 100, 200, B, 2)],
                     [(*row, ("bales", "tonnes_per_hectare"), 2)], [(*row, ("", ""), 2)], [(*row, ("kg", "kg_per_hectare"), 2)]):
            with self.assertRaises(yb.BaselineError):
                yb.summary(self.file(*rows))


class Production(Temp):
    def setUp(self):
        super().setUp()
        self.path = self.file(*self.rice(2, 3, 7), ("Maize", "Rabi", 2014, 10, 20, T, 2), ("Maize", "Rabi", 2015, 10, 20, T, 2))

    def test_hectares_and_acres(self):
        e = yb.estimate("rice", " KHARIF ", 10, path=self.path)
        self.assertEqual([e[f"production_at_{k}_yield"] for k in ("mean", "median", "lowest_past", "highest_past")], [40, 30, 20, 70])
        self.assertAlmostEqual(yb.estimate("Rice", "Kharif", 10, "acres", self.path)["production_at_mean_yield"], 10 * 0.404685642 * 4, places=9)

    def test_mean_median_and_range_production(self):
        e = yb.estimate("Rice", "Kharif", 1, "acres", self.path)
        s = e["yield_statistics"]
        self.assertEqual(e["land_area_ha"], 0.404685642)
        for out, stat in (("mean_yield", "mean"), ("median_yield", "median"), ("lowest_past_yield", "min"), ("highest_past_yield", "max")):
            self.assertAlmostEqual(e[f"production_at_{out}"], 0.404685642 * s[stat], places=12)

    def test_bad_area(self):
        for bad in (0, -1, float("nan"), float("inf"), None, "5", True):
            with self.assertRaises(yb.BaselineError, msg=repr(bad)):
                yb.estimate("Rice", "Kharif", bad, path=self.path)
        with self.assertRaises(yb.BaselineError):
            yb.estimate("Rice", "Kharif", 1, "guntas", self.path)

    def test_refuses_instead_of_guessing(self):
        for crop, season, text in (("Rice", "Summer", "Available"), ("Jowar", "Rabi", "Available"),
                                   ("Maize", "Rabi", "only 2 valid year"), ("Paddy", "Kharif", "milled rice")):
            with self.assertRaisesRegex(yb.BaselineError, text):
                yb.estimate(crop, season, 1, path=self.path)

    def test_labels_count_and_uncertainty_always_present(self):
        e = yb.estimate("Rice", "Kharif", 1, path=self.path)
        self.assertEqual(yb.LABEL, EXACT_LABEL)
        for r in (e, e["yield_statistics"], *yb.summary(self.path)):
            self.assertEqual(r["label"], EXACT_LABEL)
            self.assertIn("Not a machine-learning prediction", r["method"])
            self.assertTrue(r["n_years"] >= 1 and r["uncertainty"])
        self.assertIn("3 historical observations", e["uncertainty"][0])
        self.assertTrue(any("not a confidence interval" in n for n in e["uncertainty"]))


class NoMachineLearning(unittest.TestCase):
    def test_imports_are_standard_library_or_our_readers(self):
        with open(yb.__file__, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        names = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
        names |= {n.module.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
        self.assertEqual(names - set(sys.stdlib_module_names), {"des_report", "yield_data"})


class CommandLine(Temp):
    def test_synthetic_file_refused(self):
        self.assertEqual(run("--file", self.file(*self.rice(3)))[0], 4)

    def test_output_write_and_refusals(self):
        p = self.file(*self.rice(2, 3, 4), name="crop.csv")
        before = yd.sha256(p)
        code, text = run("--file", p, "--crop", "Rice", "--season", "Kharif", "--area", 2)
        self.assertEqual(code, 0)
        self.assertIn(EXACT_LABEL, text)
        self.assertIn("3 historical years", text)
        self.assertEqual(run("--file", p, "--crop", "Rice", "--season", "Rabi", "--area", 2)[0], 2)
        self.assertEqual(run("--file", os.path.join(self.tmp, "none.csv"))[0], 1)
        with self.assertRaises(SystemExit):
            run("--file", p, "--crop", "Rice")
        out = os.path.join(self.tmp, "out")
        self.assertEqual(run("--file", p, "--write", "--out", out)[0], 0)
        with open(os.path.join(out, "historical_yield_baseline.json"), encoding="utf-8") as fh:
            d = json.load(fh)
        self.assertEqual((d["label"], d["sources"], d["series"][0]["mean"]), (EXACT_LABEL, [{"file": "crop.csv", "sha256": before}], 3))
        self.assertEqual(yd.sha256(p), before)

    def test_never_writes_into_raw(self):
        raw = os.path.join(yb.ROOT, "data", "raw", "baseline-test-must-not-exist")
        with self.assertRaises(yb.BaselineError):
            yb.write([], self.file(*self.rice(3)), raw)
        self.assertFalse(os.path.exists(raw))


@unittest.skipUnless(os.path.exists(yb.DEFAULT_FILE), "real Raichur file not present")
class RealFile(unittest.TestCase):
    def test_matches_an_independent_calculation(self):
        with open(yb.DEFAULT_FILE, newline="", encoding="utf-8-sig") as fh:
            rows = list(csv.DictReader(fh))
        got = {(r["crop"], r["season"]): r for r in yb.summary(yb.DEFAULT_FILE)}
        self.assertEqual(sum(r["n_years"] for r in got.values()), len(rows))      # every real row used once
        for key, r in got.items():
            mine = [x for x in rows if (x["crop"], x["season"]) == key]
            v = [float(x["production_value"]) / float(x["area_hectares"]) for x in mine]
            self.assertEqual(r["n_years"], len(v))
            self.assertAlmostEqual(r["mean"], sum(v) / len(v))
            self.assertAlmostEqual(r["median"], statistics.median(v))
            self.assertEqual((r["min"], r["max"]), (min(v), max(v)))
            # the source's own rounded yields must give the same mean
            self.assertAlmostEqual(r["mean"], statistics.fmean(float(x["reported_yield"]) for x in mine), delta=0.006)
            self.assertEqual(r["production_unit"], "bales" if "Cotton" in key[0] else "tonnes")

    def test_single_year_series_give_no_estimate(self):
        for crop in ("Rice", "Groundnut"):
            with self.assertRaises(yb.BaselineError):
                yb.estimate(crop, "Rabi", 1)


if __name__ == "__main__":
    unittest.main()
