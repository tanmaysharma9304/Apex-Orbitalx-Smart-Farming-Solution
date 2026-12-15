"""
Tests for des_report.py and the Wheat Rabi series (no machine learning).

Invented numbers appear only in temporary *_SYNTHETIC files. RealWheat reads the
real report read-only and is skipped when that git-ignored file is absent.

    python analysis/tests/test_des_report.py -v
"""

import contextlib
import csv
import io
import os
import shutil
import statistics
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import des_report as dr  # noqa: E402
import import_bundle as ib  # noqa: E402
import yield_baseline as yb  # noqa: E402
import yield_data as yd  # noqa: E402

UNITS = ("Area (Hectare)", "Production (Tonnes)", "Yield (Tonne/Hectare)")
ROWS = (("2015 - 2016", "100.00", "200.00", "2.00"), ("2016 - 2017", "1,000.00", "3000.00", "3.00"), ("2017 - 2018", "10.00", "40.00", "4.00"))


def report(rows=ROWS, crop="Wheat", season="Rabi", units=UNITS, district="1. Raichur", head=("State", "District", "Year"), table="apyreport"):
    """Same structure as the portal's file, including its leftover comment."""
    h = "".join(f'<th rowspan="3">{x}</th>' for x in head)
    body = ""
    for i, r in enumerate(rows):
        place = f'<td rowspan="{len(rows)}">1. Karnataka</td><td rowspan="{len(rows)}">{district}</td>' if i == 0 else ""
        body += f"<tr>{place}" + "".join(f"<td>\n {x} </td>" for x in r) + "</tr>"
    n = len(units)
    return (f' <table border="2px" id="{table}"><thead><!--tr><th>S.No.</th><pre>Array [x] => Wheat</pre></tr-->'
            f'<tr>{h}<th colspan="{n}">{crop}</th></tr><tr><th colspan="{n}">{season}</th></tr>'
            f'<tr>{"".join(f"<th>{u}</th>" for u in units)}</tr></thead><tbody>{body}</tbody></table>').encode()


class Reader(unittest.TestCase):
    def test_rows_have_the_prepared_layout(self):
        rows = dr.parse(report())
        self.assertEqual(tuple(rows[0]), yd.PREPARED_HEADER)
        self.assertEqual(list(rows[1].values()), ["Karnataka", "Raichur", "", "Wheat", "Rabi", "2016 - 2017", "1,000.00",
                                                  "3000.00", "tonnes", "3.00", "tonnes_per_hectare"])

    def test_format_comes_from_the_content(self):
        self.assertEqual(dr.file_format(report()), "html")
        for data, kind in ((b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\0" * 9, "xls"), (b"PK\x03\x04zz", "xlsx"), (b"a,b\n1,2", "unknown"), (b"", "unknown")):
            self.assertEqual(dr.file_format(data), kind)
            with self.assertRaises(dr.ReportError):
                dr.parse(data)

    def test_two_crops_and_empty_cells(self):
        two = report().replace(b'<th colspan="3">Wheat</th>', b'<th colspan="3">Wheat</th><th colspan="3">Gram</th>') \
            .replace(b'<th colspan="3">Rabi</th>', b'<th colspan="3">Rabi</th><th colspan="3">Rabi</th>') \
            .replace(b"</tr></thead>", "".join(f"<th>{u}</th>" for u in UNITS).encode() + b"</tr></thead>") \
            .replace(b"4.00 </td></tr>", b"4.00 </td><td>5</td><td></td><td></td></tr>") \
            .replace(b"2.00 </td></tr>", b"2.00 </td><td></td><td></td><td></td></tr>") \
            .replace(b"3.00 </td></tr>", b"3.00 </td><td></td><td></td><td></td></tr>")
        gram = [r for r in dr.parse(two) if r["crop"] == "Gram"]
        self.assertEqual([(r["agricultural_year"], r["area_hectares"], r["production_value"]) for r in gram], [("2017 - 2018", "5", "")])

    def test_unreadable_or_mismatched_reports_are_refused(self):
        bad = {
            "area unit": report(units=("Area (Acre)", *UNITS[1:])),
            "mixed units": report(units=(UNITS[0], "Production (Bales)", UNITS[2])),
            "unit missing": report(units=("Area", *UNITS[1:])),
            "column order": report(units=(UNITS[1], UNITS[0], UNITS[2])),
            "two measures": report(units=UNITS[:2], rows=[r[:3] for r in ROWS]),
            "headings": report(head=("State", "Taluk", "Year")),
            "total row": report(rows=(*ROWS, ("Total", "1", "1", "1"))),
            "short row": report(rows=(ROWS[0], ROWS[1][:3])),
            "no rows": report(rows=()),
            "other table": report(table="something"),
            "two tables": report() + report(),
            "span": report().replace(b'rowspan="3"', b'rowspan="99999"'),
        }
        for why, data in bad.items():
            with self.assertRaises(dr.ReportError, msg=why):
                dr.parse(data)


class Temp(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def save(self, data, name="Wheat_SYNTHETIC.xls"):
        path = os.path.join(self.tmp, name)
        with open(path, "wb") as fh:
            fh.write(data)
        return path

    def csv(self, *rows):
        path = os.path.join(self.tmp, "crop_SYNTHETIC.csv")
        with open(path, "w", newline="", encoding="utf-8") as fh:
            w = csv.writer(fh)
            w.writerow(yd.PREPARED_HEADER)
            w.writerows(["Karnataka", "Raichur", "", *r] for r in rows)
        return path


class Baseline(Temp):
    def test_statistics(self):
        r, = yb.summary(self.save(report()))
        self.assertEqual((r["crop"], r["season"], r["n_years"]), ("Wheat", "Rabi", 3))
        self.assertEqual((r["mean"], r["median"], r["min"], r["max"], r["std_dev"]), (3, 3, 2, 4, 1))
        self.assertEqual((r["yield_unit"], r["production_unit"]), ("tonnes/hectare", "tonnes"))

    def test_bad_years_are_excluded_not_repaired(self):
        rows = (*ROWS, ("2018 - 2019", "10.00", "40.00", "9.00"), ("2019 - 2020", "10.00", "", ""), ("2020 - 2021", "0.00", "5.00", "1.00"))
        r, = yb.summary(self.save(report(rows)))
        self.assertEqual(r["n_years"], 3)
        self.assertEqual(sorted(r["years_excluded"]), ["2018-19", "2019-20", "2020-21"])

    def test_other_district_is_not_mixed_in(self):
        with self.assertRaises(yb.BaselineError):
            yb.summary(self.save(report(district="1. Koppal")))

    def test_year_range_must_be_consecutive(self):
        with self.assertRaises(yb.BaselineError):
            yb.summary(self.save(report(rows=(("2015 - 2017", "1", "1", "1"),))))

    def test_two_files_keep_crops_apart(self):
        rice = self.csv(*[("Rice", "Kharif", f"{y} - {y + 1}", 10, 30, "tonnes", 3, "tonnes_per_hectare") for y in (2014, 2015, 2016)])
        got = {r["crop"]: r for r in yb.summary([rice, self.save(report())])}
        alone, = yb.summary(rice)
        self.assertEqual({k: got["Rice"][k] for k in ("mean", "n_years", "years_used")}, {k: alone[k] for k in ("mean", "n_years", "years_used")})
        self.assertEqual(got["Wheat"]["years_without_data"], ["2014-15"])

    def test_same_year_in_two_files(self):
        same = ("Wheat", "Rabi", "2015 - 2016", "100", "200", "tonnes", "2", "tonnes_per_hectare")
        other = ("Wheat", "Rabi", "2016 - 2017", "1000", "2900", "tonnes", "2.9", "tonnes_per_hectare")
        r, = yb.summary([self.csv(same, other), self.save(report())])
        self.assertEqual(r["years_used"], ["2015-16", "2017-18"])       # identical counted once
        self.assertIn("conflicting", r["years_excluded"]["2016-17"])    # neither value is chosen

    def test_damaged_report_gives_no_result(self):
        with self.assertRaises(yb.BaselineError):
            yb.summary(self.save(b"PK\x03\x04"))


class Import(Temp):
    def test_only_portal_reports_are_copied(self):
        src, raw = os.path.join(self.tmp, "src"), os.path.join(self.tmp, "raw")
        os.makedirs(src)
        for name, data in (("Wheat.xls", report()), ("other.xls", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")):
            with open(os.path.join(src, name), "wb") as fh:
                fh.write(data)
        with contextlib.redirect_stdout(io.StringIO()):
            copies, _, skipped = ib.run(src, raw, apply=True)
        self.assertEqual((copies, skipped), ([("Wheat.xls", "crop-yield/Wheat.xls")], ["other.xls"]))
        with open(os.path.join(raw, "crop-yield", "Wheat.xls"), "rb") as fh:
            self.assertEqual(fh.read(), report())


@unittest.skipUnless(os.path.exists(yb.WHEAT_FILE), "real Wheat.xls not present")
class RealWheat(unittest.TestCase):
    """Facts about the real file as received on 2026-12-15."""

    def test_content(self):
        before = yd.sha256(yb.WHEAT_FILE)
        rows = dr.read(yb.WHEAT_FILE)
        self.assertEqual({(r["state"], r["district"], r["taluk"], r["crop"], r["season"]) for r in rows},
                         {("Karnataka", "Raichur", "", "Wheat", "Rabi")})
        self.assertEqual([r["agricultural_year"] for r in rows], [f"{y} - {y + 1}" for y in range(2015, 2023)])
        for r in rows:
            self.assertAlmostEqual(float(r["production_value"]) / float(r["area_hectares"]), float(r["reported_yield"]), delta=0.00501)
        self.assertEqual(yd.sha256(yb.WHEAT_FILE), before)

    def test_baseline_matches_an_independent_calculation(self):
        rows = dr.read(yb.WHEAT_FILE)
        v = [float(r["production_value"]) / float(r["area_hectares"]) for r in rows]
        w = next(r for r in yb.summary() if r["crop"] == "Wheat")
        self.assertEqual((w["n_years"], w["years_excluded"]), (8, {}))
        self.assertAlmostEqual(w["mean"], sum(v) / 8)
        self.assertAlmostEqual(w["median"], statistics.median(v))
        self.assertEqual((w["min"], w["max"]), (min(v), max(v)))
        self.assertAlmostEqual(w["std_dev"], statistics.stdev(v))
        self.assertTrue(any("Small crop in the district" in n for n in w["uncertainty"]))


if __name__ == "__main__":
    unittest.main()
