"""
Tests for reservoir_audit.py (descriptive; no yields are read and no model is fitted).

    python analysis/tests/test_reservoir_audit.py -v

Invented days check the rules. RealFile is skipped when the file is absent.
"""

import ast
import datetime as dt
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import reservoir_audit as ra  # noqa: E402


def series(canal=8000.0, n=123, start=dt.date(2020, 7, 1)):
    """Storage stays level because inflow equals the canal release."""
    return {start + dt.timedelta(i): {"canal": canal, "inflow": canal, "river": 0.0, "storage": 50.0} for i in range(n)}


class Rules(unittest.TestCase):
    def test_number(self):
        self.assertEqual(ra.number("1,234.5"), 1234.5)
        self.assertIsNone(ra.number(""))

    def test_complete_season(self):
        s = ra.season(series(), 2020)
        self.assertTrue(s["usable"])
        self.assertEqual((s["good_days"], s["mean_cusecs"], s["first_day_over_3000_cusecs"]), (123, 8000, "2020-07-01"))

    def test_problems_are_named_and_left_out(self):
        d, day = series(), dt.date(2020, 8, 1)
        for canal, inflow, why in ((60000.0, 60000.0, "impossibly high"), (8.123, 8000.0, "wrong unit (thousands)"),
                                   (8000.0, 40000.0, "water balance does not close"), (None, 8000.0, "missing")):
            d[day].update(canal=canal, inflow=inflow)
            self.assertEqual(ra.problem(d, day), why)
        s = ra.season(d, 2020)
        self.assertEqual((s["good_days"], s["mean_cusecs"]), (122, 8000))

    def test_zero_and_small_whole_values_are_real(self):
        d, day = series(), dt.date(2020, 7, 5)
        for v in (0.0, 20.0):
            d[day].update(canal=v, inflow=v)
            self.assertEqual(ra.problem(d, day), "")

    def test_season_with_gaps_gives_no_average(self):
        s = ra.season(series(n=100), 2020)
        self.assertFalse(s["usable"])
        self.assertIsNone(s["mean_cusecs"])

    def test_water_balance(self):
        d = series(n=2)
        d[dt.date(2020, 7, 2)].update(inflow=8000 + 1e9 / 86400, storage=51.0)     # one extra TMC in, one TMC stored
        self.assertAlmostEqual(ra.imbalance(d, dt.date(2020, 7, 2)), 0)

    def test_no_model_library_and_no_yields(self):
        with open(ra.__file__, encoding="utf-8") as fh:
            tree = ast.parse(fh.read())
        mods = {a.name.split(".")[0] for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
        self.assertFalse(mods & {"sklearn", "xgboost", "numpy", "pandas", "yield_baseline", "neighbour_audit", "train_yield_model"})


@unittest.skipUnless(os.path.exists(ra.SOURCE), "reservoir file is not here")
class RealFile(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.days, cls.r = ra.load(), ra.audit()

    def test_equal_to_central_water_commission_bulletins(self):
        # Daily bulletins of 8 August and 9 September 2019: inflow 102,443 and 96,540; total outflow 96,317 cusecs.
        self.assertAlmostEqual(self.days[dt.date(2019, 8, 8)]["inflow"], 102443, delta=10)
        d = self.days[dt.date(2019, 9, 9)]
        self.assertAlmostEqual(d["inflow"], 96540, delta=10)
        self.assertEqual(d["river"] + d["canal"], 96317)

    def test_close_to_tungabhadra_board_totals(self):
        # Annual reports, TMC: inflow 114.608 and 495.971; net use 108.508 and 194.365.
        for year, inflow, use in ((2023, 114.608, 108.508), (2024, 495.971, 194.365)):
            w = self.r["water_years"][year]
            self.assertAlmostEqual(w["inflow"] / inflow, 1, delta=0.02)
            self.assertAlmostEqual(w["canal"] / use, 1, delta=0.02)

    def test_numbers_in_the_report(self):
        self.assertEqual(self.r["usable_2006_2013"], [2006, 2009, 2010, 2011, 2013])
        self.assertEqual(self.r["usable_2014_2022"], [2014, 2018, 2020, 2021, 2022])
        self.assertEqual(self.r["seasons"][2019]["problems"]["wrong unit (thousands)"], 47)


if __name__ == "__main__":
    unittest.main()
