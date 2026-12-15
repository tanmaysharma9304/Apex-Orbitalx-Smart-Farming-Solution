"""
Tests for phase4_audit.py (descriptive audit; no model is fitted).

    python analysis/tests/test_phase4_audit.py -v

Small invented lists check the arithmetic. RealAudit reads the real files
read-only and is skipped when they are absent.
"""

import ast
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import phase4_audit as pa  # noqa: E402
import train_yield_model as tym  # noqa: E402  (only its limits; ML libraries are not imported)
import yield_baseline as yb  # noqa: E402
import yield_data as yd  # noqa: E402


class Arithmetic(unittest.TestCase):
    def test_spearman_and_exact_p(self):
        rho, p = pa.spearman([1.0, 2.0, 3.0, 4.0], [10.0, 20.0, 30.0, 40.0])
        self.assertAlmostEqual(rho, 1)
        self.assertAlmostEqual(p, 2 / 24)           # only the sorted and the reversed order are as extreme
        rho, p = pa.spearman([1.0, 2.0, 3.0, 4.0], [2.0, 1.0, 4.0, 3.0])
        self.assertAlmostEqual(rho, 0.6)
        self.assertAlmostEqual(p, 10 / 24)
        self.assertEqual(pa.spearman([1.0, 1.0, 1.0], [1.0, 2.0, 3.0]), (None, None))
        with self.assertRaises(ValueError):
            pa.spearman([1.0] * 10, [1.0] * 10)

    def test_ties_share_a_rank(self):
        self.assertEqual(pa.ranks([5, 1, 5]), [2.5, 1, 2.5])

    def test_pairs_needed(self):
        self.assertEqual([pa.needed_pairs(r) for r in (0.5, 0.7)], [30, 14])

    def test_average_errors(self):
        e = pa.average_errors([1.0, 2.0, 3.0, 6.0])
        self.assertAlmostEqual(e["previous_year"], 5 / 3)
        self.assertEqual((e["mean_of_earlier_years"], e["earlier_years_scored"]), (4, 1))     # 6 against the mean of 1, 2, 3
        self.assertAlmostEqual(e["leave_one_out_mean"], (8 / 3 + 4 / 3 + 0 + 4) / 4)

    def test_season_months_follow_the_crop_year(self):
        self.assertEqual(pa.season_months(2018, "Kharif"), [(2018, m) for m in range(6, 11)])
        self.assertEqual(pa.season_months(2018, "Rabi"), [(2018, 10), (2018, 11), (2018, 12), (2019, 1), (2019, 2)])

    def test_missing_satellite_months_stay_missing(self):
        self.assertEqual(pa.season_index({(2018, 6): 0.2, (2018, 10): 0.6}, 2018, "Kharif"), (0.4, 2, 5))
        self.assertEqual(pa.season_index({}, 2018, "Kharif"), (None, 0, 5))


class Readiness(unittest.TestCase):
    def test_classes(self):
        self.assertEqual(pa.readiness(0, 0)[0], "INSUFFICIENT DATA")
        self.assertEqual(pa.readiness(9, 100_000)[0], "INSUFFICIENT DATA")
        self.assertEqual(pa.readiness(19, 100_000)[0], "INSUFFICIENT DATA")
        self.assertEqual(pa.readiness(24, 150)[0], "DATA QUALITY ISSUES")
        self.assertEqual(pa.readiness(24, 100_000), ("READY FOR TRAINING", []))

    def test_limits_are_those_of_the_training_gate(self):
        for name in ("TEST_YEARS", "MIN_TRAIN_YEARS", "MIN_VAL_FOLDS", "MIN_USABLE_YEARS"):
            self.assertEqual(getattr(pa, name), getattr(tym, name), name)


class NoModel(unittest.TestCase):
    def test_only_standard_library_and_our_readers(self):
        with open(pa.__file__, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        names = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
        names |= {n.module.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)}
        self.assertEqual(names - set(sys.stdlib_module_names), {"yield_baseline", "yield_data", "yield_features"})


HAVE_REAL = all(os.path.exists(p) for p in (yb.DEFAULT_FILE, yb.WHEAT_FILE, os.path.join(pa.SATELLITE, pa.NDVI_FILES["ndvi"][0]),
                                            os.path.join(pa.RAW, "imd-gridded-rainfall")))


@unittest.skipUnless(HAVE_REAL, "real data not present")
class RealAudit(unittest.TestCase):
    """Facts about the real files as received on 2026-12-15."""

    @classmethod
    def setUpClass(cls):
        cls.before = [yd.sha256(p) for p in yb.DEFAULT_FILES]
        cls.crops = {c["crop"]: c for c in pa.audit()["crops"]}

    def test_scope_is_the_three_crops(self):
        self.assertEqual(list(self.crops), ["Rice", "Wheat", "Sugarcane"])

    def test_observations_are_years_not_daily_rows(self):
        self.assertEqual({k: c["observations"] for k, c in self.crops.items()}, {"Rice": 9, "Wheat": 8, "Sugarcane": 0})
        for k in ("Rice", "Wheat"):
            self.assertEqual(len(self.crops[k]["rows"]), len({r["year"] for r in self.crops[k]["rows"]}))

    def test_no_crop_is_ready(self):
        for c in self.crops.values():
            self.assertEqual(c["classification"], "INSUFFICIENT DATA", c["crop"])

    def test_no_relation_survives_the_number_of_tests(self):
        for k in ("Rice", "Wheat"):
            self.assertGreater(self.crops[k]["smallest_p"], self.crops[k]["p_limit_for_many_tests"])

    def test_first_rice_year_has_no_satellite_value(self):
        first = self.crops["Rice"]["rows"][0]
        self.assertEqual((first["year"], first["ndvi_mean"], first["ndvi_months_used"]), ("2014-15", None, 0))

    def test_raw_files_unchanged(self):
        self.assertEqual([yd.sha256(p) for p in yb.DEFAULT_FILES], self.before)


if __name__ == "__main__":
    unittest.main()
