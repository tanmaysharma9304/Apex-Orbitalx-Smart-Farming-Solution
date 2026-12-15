"""
Tests for district_weather.py (weather only; no yields are read and no model is fitted).

    python analysis/tests/test_district_weather.py -v

Invented shapes and values check the arithmetic. Real files are only read; those tests are
skipped when the files are absent. Nothing is downloaded.
"""

import ast
import csv
import os
import struct
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import district_weather as dw  # noqa: E402
import neighbour_audit as na  # noqa: E402


def box(x0, y0, x1, y1):
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]


def poly(*rings):
    return {"type": "Polygon", "coordinates": list(rings)}


class Geometry(unittest.TestCase):
    def test_shared_area(self):
        cos = dw.math.cos(dw.math.radians(15.5))
        self.assertAlmostEqual(dw.shared_area(poly(box(76.5, 15, 78, 16)), 15.5, 76.5, 1), 0.5 * cos)
        self.assertEqual(dw.shared_area(poly(box(80, 15, 81, 16)), 15.5, 76.5, 1), 0)

    def test_hole_and_concave_shape(self):
        cos = dw.math.cos(dw.math.radians(15.5))
        with_hole = poly(box(76, 15, 77, 16), box(76.25, 15.25, 76.75, 15.75))
        self.assertAlmostEqual(dw.shared_area(with_hole, 15.5, 76.5, 1), 0.75 * cos)
        u = poly([[75, 15], [78, 15], [78, 16], [76.8, 16], [76.8, 15.2], [76.2, 15.2], [76.2, 16], [75, 16], [75, 15]])
        self.assertAlmostEqual(dw.shared_area(u, 15.5, 76.5, 1), (1 - 0.6 * 0.8) * cos)

    def test_weights_add_up_and_window_must_cover_the_district(self):
        w = dw.weights({"A": poly(box(75.5, 15, 76.5, 16))}, ("A",), "tmax")
        self.assertEqual(sorted(w), ["15.5N_75.5E", "15.5N_76.5E"])
        self.assertAlmostEqual(w["15.5N_75.5E"], 0.5)
        with self.assertRaises(ValueError):
            dw.weights({"A": poly(box(77, 15, 79, 16))}, ("A",), "tmax")


class Values(unittest.TestCase):
    def test_missing_cell_makes_the_day_missing(self):
        w = {"a": 0.25, "b": 0.75}
        self.assertEqual(dw.district_day({"a": 4.0, "b": 8.0}, w), 7.0)
        self.assertIsNone(dw.district_day({"a": None, "b": 8.0}, w))

    def test_undefined_codes(self):
        self.assertTrue(dw.missing("rain", -999.0) and dw.missing("tmax", 99.9))
        self.assertFalse(dw.missing("rain", 0.0) or dw.missing("tmax", 45.0))

    def test_decode_reads_the_right_cell_and_checks_the_layout(self):
        n = dw.tp.N
        v = [99.9] * (n * n * 365)
        v[dw.tp.index(1, 15.5, 76.5)] = 31.25
        rows = dw.decode("tmax", 2023, struct.pack(f"<{len(v)}f", *v))
        self.assertEqual(rows[1][0], "2023-01-02")
        self.assertEqual(rows[1][1][dw.names("tmax").index("15.5N_76.5E")], "31.25")
        v[dw.tp.index(0, 10.5, 70.5)] = 30.0
        with self.assertRaises(ValueError):
            dw.decode("tmax", 2023, struct.pack(f"<{len(v)}f", *v))

    def test_suspect_cell(self):
        cells = {c: 100.0 for c in dw.names("rain")}
        self.assertEqual(dw.suspect_cells({"2000-01-01": cells}, 2000, 2000)[2000], set())
        self.assertEqual(dw.suspect_cells({"2000-01-01": {**cells, "15.5N_76.5E": 30.0}}, 2000, 2000)[2000], {"15.5N_76.5E"})


class Rules(unittest.TestCase):
    def test_units_match_the_yield_audit(self):
        known = {na.unit(d, y) for d in (na.HOME, *na.NEIGHBOURS) for y in range(1997, 2023)}
        self.assertLessEqual(set(dw.UNITS), known)

    def test_no_model_library_and_no_yields(self):
        with open(dw.__file__, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        mods = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
        self.assertFalse(mods & {"sklearn", "xgboost", "numpy", "pandas", "train_yield_model", "yield_baseline", "neighbour_audit", "ssl"})


@unittest.skipUnless(os.path.exists(dw.BOUNDARIES), "district boundaries are not here")
class RealShapes(unittest.TestCase):
    def test_areas_and_weights(self):
        shapes = dw.load_shapes()
        for unit, parts, km2 in (("Raichur", ("Raichur",), 8440), ("Koppal", ("Koppal",), 5570), ("Yadgir", ("Yadgir",), 5270)):
            lats, lons, step = dw.GRID["rain"]
            area = sum(dw.shared_area(shapes[p], la, lo, step) for p in parts for la in lats for lo in lons) * 111.32 * 110.57
            self.assertAlmostEqual(area / km2, 1, delta=0.03, msg=unit)
        for parts in dw.UNITS.values():
            for var in dw.VARS:
                self.assertAlmostEqual(sum(dw.weights(shapes, parts, var).values()), 1)


@unittest.skipUnless(os.path.exists(os.path.join(dw.OUT, "district_kharif_weather.csv")), "district weather is not built")
class RealOutput(unittest.TestCase):
    def test_every_unit_has_every_season(self):
        with open(os.path.join(dw.OUT, "district_kharif_weather.csv"), newline="", encoding="utf-8") as fh:
            rows = list(csv.DictReader(fh))
        self.assertEqual(len(rows), len(dw.UNITS) * (dw.LAST - dw.FIRST + 1))
        self.assertFalse([r["year"] for r in rows if r["missing"]])
        self.assertTrue(all(0 < float(r["season_rain_mm"]) < 3000 for r in rows))


if __name__ == "__main__":
    unittest.main()
