"""
Tests for the team's dataset bundle: bundle_data.py, import_bundle.py and the
PREPARED crop layout in yield_data.py.

Two kinds of test, kept apart:
  RealFiles        reads the real files in data/raw/ (git-ignored, so these
                   tests are skipped on a machine without them). Read-only.
  everything else  uses the REAL HEADERS with a few invented numbers, written to
                   temporary folders as *_SYNTHETIC.csv. They test code only and
                   are never used for training.
No model is trained here.

    python analysis/tests/test_dataset_bundle.py -v      (standard library only)
"""

import contextlib
import csv
import io
import os
import shutil
import sys
import tempfile
import unittest
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import bundle_data as bd  # noqa: E402
import import_bundle as ib  # noqa: E402
import train_yield_model as tym  # noqa: E402
import validate_yield_data as vyd  # noqa: E402
import yield_data as yd  # noqa: E402

REAL_CROP = os.path.join(bd.DEFAULT_CROP, "raichur_crop_production_long.csv")
HAVE_REAL = os.path.exists(REAL_CROP) and os.path.isdir(os.path.join(bd.DEFAULT_BUNDLE, "satellite"))
EMPTY_ZIP = b"PK\x05\x06" + b"\x00" * 18         # exactly what the failed 22-byte download contains


def quiet(fn, *a, **k):
    with contextlib.redirect_stdout(io.StringIO()) as out:
        return fn(*a, **k), out.getvalue()


class Temp(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def csv(self, header, rows, name="t_SYNTHETIC.csv", folder=None):
        path = os.path.join(folder or self.tmp, name)
        with open(path, "w", newline="", encoding="utf-8") as fh:
            csv.writer(fh).writerows([header, *rows])
        return path

    def crop(self, *rows, name="crop_SYNTHETIC.csv"):
        """rows: (crop, season, year text, area, production, unit, yield, yield unit)"""
        return self.csv(yd.PREPARED_HEADER, [("Karnataka", "Raichur", "", *r) for r in rows], name)

    def kind(self, kind, *rows):
        return bd.read_bundle_file(self.csv(bd.SCHEMAS[kind][0], rows))


T = ("tonnes", "tonnes_per_hectare")


class PreparedCropLayout(Temp):
    def series(self):
        _, recs = yd.read_dir(self.tmp)
        return yd.validate(recs)

    def test_recognised_and_labelled_district(self):
        rep, recs = yd.read_file(self.crop(("Rice", "Kharif", "2014 - 2015", 1000, 3000, T[0], 3.0, T[1])))
        self.assertEqual(rep["layout"], "PREPARED")
        self.assertEqual(rep["missing_in_raichur_records"], {})
        self.assertEqual((recs[0]["year"], recs[0]["area_ha"], recs[0]["production_t"]), (2014, 1000, 3000))
        self.assertEqual(recs[0]["family"], "DES")

    def test_year_text(self):
        for text, want in (("2014 - 2015", 2014), ("2014-15", 2014), ("1999 - 2000", 1999), ("1999-00", 1999),
                           ("2010", 2010), ("2014 - 2016", None), ("2014 - 2013", None), ("", None)):
            self.assertEqual(yd._year(text), want, text)

    def test_bales_never_read_as_tonnes(self):
        self.crop(("Cotton(lint)", "Kharif", "2014 - 2015", 1000, 2000, "bales", 2.0, "bales_per_hectare"))
        rep = self.series()[0][("DES", "cottonlint", "kharif")]
        self.assertEqual(rep["n_valid"], 0)
        self.assertIn("bales", rep["excluded"]["2014"])
        self.assertIn("blocked", rep["units"])
        self.assertTrue(any("units" in r for r in tym.gate(rep, [], [])))

    def test_missing_or_mixed_units_are_excluded(self):
        self.crop(("Rice", "Kharif", "2014 - 2015", 1000, 3000, "", 3.0, ""),
                  ("Rice", "Kharif", "2015 - 2016", 1000, 3000, "tonnes", 3.0, "bales_per_hectare"),
                  ("Rice", "Kharif", "2016 - 2017", 1000, 3000, *(T[0], 3.0, T[1])))
        rep = self.series()[0][("DES", "rice", "kharif")]
        self.assertEqual([v["year"] for v in rep["valid"]], [2016])
        self.assertIn("blocked", rep["units"])

    def test_reported_yield_checked_with_rounding(self):
        self.crop(("Gram", "Rabi", "2014 - 2015", 10000, 546, T[0], 0.05, T[1]),      # 0.0546 rounds to 0.05
                  ("Gram", "Rabi", "2015 - 2016", 10000, 5460, T[0], 0.95, T[1]))     # wrong
        rep = self.series()[0][("DES", "gram", "rabi")]
        self.assertEqual([v["year"] for v in rep["valid"]], [2014])
        self.assertIn("reported yield", rep["excluded"]["2015"])

    def test_same_year_in_a_datagov_file_is_not_counted_twice(self):
        self.crop(("Rice", "Kharif", "2014 - 2015", 1000, 3000, T[0], 3.0, T[1]),
                  ("Rice", "Kharif", "2015 - 2016", 1000, 3000, T[0], 3.0, T[1]))
        self.csv(("State_Name", "District_Name", "Crop_Year", "Season", "Crop", "Area", "Production"),
                 [("Karnataka", "RAICHUR", 2013, "Kharif     ", "Rice", 900, 2500),
                  ("Karnataka", "RAICHUR", 2014, "Kharif     ", "Rice", 1000, 3000),
                  ("Karnataka", "RAICHUR", 2015, "Kharif     ", "Rice", 1000, 9999)], "des_SYNTHETIC.csv")
        series, dup = self.series()
        rep = series[("DES", "rice", "kharif")]
        self.assertEqual([v["year"] for v in rep["valid"]], [2013, 2014])       # 2014 once
        self.assertEqual([c["year"] for c in dup["conflicts"]], [2015])         # disagreement: excluded

    def test_taluk_rows_kept_apart(self):
        path = self.csv(yd.PREPARED_HEADER,
                        [("Karnataka", "Raichur", "Sindhanur", "Rice", "Kharif", "2014 - 2015", 10, 30, T[0], 3.0, T[1])])
        rep, recs = yd.read_file(path)
        self.assertEqual((rep["taluk_rows_skipped"], recs), (1, []))


class BundleReaders(Temp):
    def test_unknown_header(self):
        rep, rows = bd.read_bundle_file(self.csv(("a", "b"), [(1, 2)]))
        self.assertIn("UNRECOGNISED", rep["kind"])
        self.assertEqual(rows, [])

    def test_monthly_blank_stays_missing_and_low_pixels_flagged(self):
        rep, rows = self.kind("ndvi_monthly", ("2015-01", 2015, 1, 2, 0.4, 1000), ("2015-02", 2015, 2, 2, 0.5, 1000),
                              ("2015-03", 2015, 3, 2, 0.5, 1000), ("2015-07", 2015, 7, 1, 0.1, 50),
                              ("2015-09", 2015, 9, 0, "", ""))
        self.assertEqual(rep["errors"], [])
        self.assertIsNone(rows[4]["mean"])
        self.assertEqual(rep["flags"], {"missing_months": ["2015-09"], "low_pixel_months": ["2015-07"]})
        self.assertEqual(rows[3]["mean"], 0.1)      # flagged, not removed

    def test_monthly_errors(self):
        rep, _ = self.kind("evi_monthly", ("2015-01", 2015, 2, 2, 0.4, 9), ("2015-02", 2015, 2, 2, 4.0, 9))
        self.assertEqual(len(rep["errors"]), 3)     # date mismatch, out of range, repeated month

    def test_yearly_float_years(self):
        for kind, row in (("evi_yearly_landsat", ("2015.0", 0.28, 41)), ("evi_yearly_modis", ("2015.0", 0.3, 0.5, 23)),
                          ("ndvi_yearly_landsat", ("2015.0", 0.4, 0.7, 41, "LANDSAT"))):
            rep, rows = self.kind(kind, row)
            self.assertEqual((rows[0]["year"], rep["errors"]), (2015, []))
            self.assertIsNotNone(rows[0]["mean"])

    def test_power_missing_marker_leap_day_and_gap(self):
        v = (24, 14, 32, 19, 58, 2, .5, .6, .6)
        rep, rows = self.kind("power_daily", (2012, 59, *v, 0), (2012, 60, *v, -999), (2012, 62, *v, 1))
        self.assertEqual([r["date"] for r in rows], ["2012-02-28", "2012-02-29", "2012-03-02"])
        self.assertIsNone(rows[1]["PRECTOTCORR"])
        self.assertEqual(rep["flags"], {"missing_days": 1, "missing_values": 1})
        self.assertTrue(self.kind("power_daily", (2013, 366, *v, 0))[0]["errors"])

    def test_groundwater_dates_and_place(self):
        row = lambda date, year, taluk="Sindhanur", lat=15.8: (1, "Karnataka", "Raichur", taluk, "W", lat, 76.7, date, year,  # noqa: E731
                                                               "Pre-monsoon", 4.3, "CGWB")
        rep, rows = self.kind("groundwater_pre", row("25-05-94", 1994), row("25-05-04", 2004))
        self.assertEqual(([r["date"] for r in rows], rep["errors"]), (["1994-05-25", "2004-05-25"], []))
        for bad in (row("25-05-94", 1995), row("31-02-94", 1994), row("25-05-94", 1994, "Manvi"), row("25-05-94", 1994, lat=51)):
            self.assertEqual(len(self.kind("groundwater_pre", bad)[0]["errors"]), 1, bad)

    def test_canals(self):
        row = lambda km, uid: (1, "", "", "perennial", "", km, 15.7, 76.8, "Sindhanur", "Raichur", "Karnataka", "", uid)  # noqa: E731
        rep, _ = self.kind("canals_soi", row(2.5, "a"), row(0.0, "b"), row(1, "b"))
        self.assertEqual((rep["errors"], rep["flags"]["zero_length_rows"], rep["flags"]["repeated_ids"]), ([], [3], ["b"]))
        self.assertTrue(self.kind("canals_soi", row(-1, "a"))[0]["errors"])

    def test_ragged_row_reported(self):
        path = self.csv(bd.SCHEMAS["evi_yearly_landsat"][0], [(2015, 0.2), (2016, 0.3, 4)])
        rep, rows = bd.read_bundle_file(path)
        self.assertEqual((len(rep["errors"]), len(rows)), (1, 1))


class SafeImport(Temp):
    def setUp(self):
        super().setUp()
        self.src, self.raw = os.path.join(self.tmp, "src"), os.path.join(self.tmp, "raw")
        os.makedirs(self.src)
        self.csv(bd.SCHEMAS["evi_yearly_landsat"][0], [(2015, 0.2, 3)], "evi(2)_SYNTHETIC.csv", self.src)
        with open(os.path.join(self.src, "notes.txt"), "w") as fh:
            fh.write("x")
        self.target = os.path.join(self.raw, "team-bundle", "satellite", "evi(2)_SYNTHETIC.csv")

    def zip(self, name, entries):
        path = os.path.join(self.tmp, name)
        with zipfile.ZipFile(path, "w") as z:
            for n, data in entries.items():
                z.writestr(n, data)
        return path

    def refused(self, source, text):
        code, out = quiet(ib.main, [source, "--raw", self.raw, "--apply"])
        self.assertEqual(code, 1)
        self.assertIn(text, out)
        self.assertFalse(os.path.exists(self.raw))

    def test_empty_zip_refused(self):
        path = os.path.join(self.tmp, "e.zip")
        with open(path, "wb") as fh:
            fh.write(EMPTY_ZIP)
        self.refused(path, "EMPTY")
        self.refused(self.zip("z.zip", {"a.csv": ""}), "EMPTY")

    def test_damaged_and_unsafe_zip_refused(self):
        path = os.path.join(self.tmp, "cut.zip")
        with open(path, "wb") as fh:
            fh.write(b"PK\x03\x04 cut off")
        self.refused(path, "not a valid ZIP")
        self.refused(self.zip("u.zip", {"../evil.csv": "x"}), "unsafe path")

    def test_dry_run_writes_nothing(self):
        code, out = quiet(ib.main, [self.src, "--raw", self.raw])
        self.assertEqual(code, 0)
        self.assertIn("DRY RUN", out)
        self.assertFalse(os.path.exists(self.raw))

    def test_copy_is_identical_and_repeatable(self):
        before = ib.read_folder(self.src)
        (copies, _, skipped), _ = quiet(ib.run, self.src, self.raw, True)
        self.assertEqual((len(copies), skipped), (1, ["notes.txt"]))
        with open(self.target, "rb") as fh:
            self.assertEqual(fh.read(), before["evi(2)_SYNTHETIC.csv"])
        self.assertEqual(ib.read_folder(self.src), before)
        (copies, present, _), _ = quiet(ib.run, self.src, self.raw, True)
        self.assertEqual((len(copies), len(present)), (0, 1))

    def test_never_overwrites(self):
        os.makedirs(os.path.dirname(self.target))
        with open(self.target, "w") as fh:
            fh.write("someone else's data")
        self.csv(bd.SCHEMAS["evi_yearly_modis"][0], [(2015, 0.2, 0.3, 3)], "a_SYNTHETIC.csv", self.src)
        code, out = quiet(ib.main, [self.src, "--raw", self.raw, "--apply"])
        self.assertEqual(code, 1)
        self.assertIn("DIFFERENT", out)
        with open(self.target) as fh:
            self.assertEqual(fh.read(), "someone else's data")
        self.assertEqual(len(bd.csv_files(self.raw)), 1)      # the other file was not copied either

    def test_good_zip(self):
        src = self.zip("ok.zip", {"data/" + n: d for n, d in ib.read_folder(self.src).items()})
        (copies, _, _), _ = quiet(ib.run, src, self.raw, True)
        self.assertEqual(len(copies), 1)
        self.assertTrue(os.path.exists(self.target))


@unittest.skipUnless(HAVE_REAL, "real dataset bundle not present in data/raw/")
class RealFiles(Temp):
    """Facts about the real files as received on 2026-12-15."""

    def test_every_file_recognised_and_clean(self):
        kinds = {}
        for p in bd.csv_files(bd.DEFAULT_BUNDLE) + [REAL_CROP]:
            rep, rows = bd.read_bundle_file(p)
            self.assertEqual(rep["errors"], [], rep["file"])
            self.assertEqual(rep["rows"], len(rows), rep["file"])
            kinds[rep["kind"]] = rep
        self.assertEqual(set(kinds), set(bd.SCHEMAS))
        self.assertEqual(kinds["power_daily"]["rows"], 5844)
        self.assertEqual(kinds["power_daily"]["flags"]["missing_days"], 0)
        self.assertEqual(kinds["ndvi_monthly"]["flags"]["missing_months"], ["2015-09", "2018-07", "2020-08", "2021-07"])
        self.assertEqual(kinds["groundwater_post"]["years"], [1994, 2023])

    def test_crop_records(self):
        rep, recs = yd.read_file(REAL_CROP)
        self.assertEqual((rep["layout"], len(recs)), ("PREPARED", 70))
        self.assertEqual(rep["coverage"]["years"], [2014, 2022])
        self.assertEqual(rep["coverage"]["raichur_name_variants"], ["Raichur"])
        series, dup = yd.validate(recs)
        self.assertEqual((dup["exact_duplicates"], dup["conflicts"]), (0, []))
        for key, s in series.items():
            if "cotton" in key[1]:
                self.assertEqual(s["n_valid"], 0)
            else:
                self.assertEqual(s["excluded"], {}, key)      # every tonnes row passes the yield check
        self.assertEqual(series[("DES", "rice", "kharif")]["n_valid"], 9)

    def test_real_data_is_not_ready_for_training(self):
        before = vyd.snapshot(bd.DEFAULT_CROP)
        code, _ = quiet(vyd.main, ["--yield-dir", bd.DEFAULT_CROP, "--out", self.tmp])
        _, _, prepared = tym.prepare(bd.DEFAULT_CROP, tym.DEFAULT_WEATHER_RAW)
        for p in prepared:
            if p["report"]["n_valid"] < tym.MIN_USABLE_YEARS:
                self.assertTrue(p["gate"], p["key"])
        if os.listdir(bd.DEFAULT_CROP).count("raichur_crop_production_long.csv") == len(bd.csv_files(bd.DEFAULT_CROP)):
            self.assertEqual(code, 2)       # 9 years only: must refuse until a longer record is added
        self.assertEqual(vyd.snapshot(bd.DEFAULT_CROP), before)


if __name__ == "__main__":
    unittest.main()
