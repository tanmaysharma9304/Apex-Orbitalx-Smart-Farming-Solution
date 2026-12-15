"""
Tests for neighbour_audit.py (descriptive; no model is fitted).

    python analysis/tests/test_neighbour_audit.py -v

Invented rows in a temporary folder check the rules. RealFiles is skipped when the files are absent.
"""

import ast
import csv
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import neighbour_audit as na  # noqa: E402
import yield_baseline as yb  # noqa: E402

COLS = ["id", "year", "state_name", "district_name", "crop_name", "season", "area", "area_unit",
        "production", "production_unit", "yield", "yield_unit"]


def row(d="Koppal", y=2015, crop="Rice", season="Kharif", area=2000.0, yld=3.0, **kw):
    return {"id": 1, "year": f"{y}-{y + 1}", "state_name": "Karnataka", "district_name": d, "crop_name": crop, "season": season,
            "area": area, "area_unit": "Hectare", "production": area * yld, "production_unit": "Tonnes",
            "yield": yld, "yield_unit": "Tonnes/Hectare", **kw}


def load(rows, **kw):
    with tempfile.TemporaryDirectory() as t:
        path = os.path.join(t, "x.csv")
        with open(path, "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, COLS)
            w.writeheader()
            w.writerows(rows)
        return na.load(path, **kw)


class Rules(unittest.TestCase):
    def test_district_is_kept_and_total_rows_are_not_observations(self):
        d = load([row("Koppal"), row("Raichur", yld=4.0), row("Koppal", season="Total")])
        self.assertEqual(sorted(k[2] for k in d), ["Koppal", "Raichur"])
        self.assertEqual(d["Rice", "Kharif", "Koppal", 2015]["yield"], 3.0)

    def test_duplicates_units_and_other_states_are_refused(self):
        for bad in ([row(), row()], [row(area_unit="Acre")], [row(state_name="Telangana")]):
            with self.assertRaises(ValueError):
                load(bad)

    def test_upag_units_and_sugarcane_season(self):
        d = load([row(crop="Sugarcane", season="Kharif", yld=90000.0)], upag=True)
        self.assertEqual(d["Sugarcane", "Whole Year", "Koppal", 2015]["yield"], 90.0)

    def test_old_boundary_is_a_separate_unit(self):
        self.assertEqual(na.unit("Kalaburagi", 2009), "Kalaburagi (undivided, with Yadgir)")
        self.assertEqual(na.unit("Kalaburagi", 2010), "Kalaburagi")
        self.assertEqual(na.unit("Koppal", 1998), "Koppal")

    def test_flags(self):
        f = na.flags(load([row("A"), row("B"), row("C"), row("D", yld=2.0, area=50.0), row("E", yld=2.0),
                           row("F", yld=1.0, production=9000.0), row("G", area=0.0)]), "Rice", "Kharif")
        self.assertEqual(f["A", 2015], ["same yield in 3 or more districts"])
        self.assertEqual(f["D", 2015], ["small area"])
        self.assertEqual(f["E", 2015], [])                       # two equal yields can be chance
        self.assertEqual(f["F", 2015], ["yield is not production / area"])
        self.assertEqual(f["G", 2015], ["missing or zero"])

    def test_changes_skip_gaps(self):
        self.assertEqual(na.changes({2001: 1.0, 2002: 3.0, 2004: 9.0}), {2002: 2.0})

    def test_effective_districts(self):
        self.assertEqual(na.effective_districts(4, 1), 1)
        self.assertEqual(na.effective_districts(4, 0), 4)

    def test_raichur_is_never_pooled_with_neighbours(self):
        rows = [row(d, y, yld=2 + (y * k % 7) / 10 + k / 100) for k, d in ((2, "Koppal"), (3, "Yadgir"), (5, "Raichur")) for y in range(2010, 2023)]
        s = na.audit_series(load(rows), "Rice", "Kharif")
        self.assertEqual(s["comparable_districts"], ["Koppal", "Yadgir"])
        self.assertEqual((s["district_years_without_flag"], s["distinct_years"]), (26, 13))

    def test_no_model_library_and_apart_from_baseline(self):
        with open(na.__file__, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        names = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
        names |= {n.module.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
        self.assertFalse(names & {"sklearn", "xgboost", "numpy", "pandas", "train_yield_model"})
        self.assertNotIn("crop-yield", na.FOLDER)


@unittest.skipUnless(os.path.exists(os.path.join(na.FOLDER, na.DES)), "neighbouring-district files are not here")
class RealFiles(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.r = na.audit()
        cls.paddy, cls.wheat, cls.cane = cls.r["series"]

    def test_portal_copy_equals_own_raichur_files(self):
        for name, n in (("rice kharif", 9), ("wheat rabi", 8)):
            self.assertEqual(self.r["raichur_check"][name], {"own_years": n, "found": n, "equal": n})

    def test_old_raichur_paddy_years_were_not_downloaded(self):
        self.assertEqual(self.paddy["districts"]["Raichur"]["first"], "2014-15")

    def test_numbers_in_the_report(self):
        self.assertEqual([s["district_years_without_flag"] for s in self.r["series"]], [89, 112, 87])
        self.assertEqual([s["distinct_years_without_2002_2003"] for s in self.r["series"]], [24, 24, 22])
        self.assertEqual([s["all_karnataka"]["shared_by_3_or_more"] for s in self.r["series"]], [0, 35, 150])
        self.assertEqual(self.paddy["before_2014"], {"district_years": 54, "distinct_years_without_2002_2003": 15})

    def test_baseline_is_unchanged_by_these_files(self):
        self.assertEqual(len(yb.load()[("rice", "kharif")]["valid"]), 9)


if __name__ == "__main__":
    unittest.main()
