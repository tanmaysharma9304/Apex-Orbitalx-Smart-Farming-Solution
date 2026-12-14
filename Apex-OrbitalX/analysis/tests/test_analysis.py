"""Unit tests for analysis/ (stdlib unittest). Synthetic numbers here are TEST FIXTURES only, never data.
Run: python analysis/tests/test_analysis.py -v   (from Apex-OrbitalX/)"""
import csv, math, os, random, statistics, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import spi
import suitability as su


class GammaMaths(unittest.TestCase):
    def test_closed_forms(self):
        self.assertAlmostEqual(spi.gammainc_lower_reg(1, 2.0), 1 - math.exp(-2), places=10)
        self.assertAlmostEqual(spi.gammainc_lower_reg(2, 3.0), 1 - math.exp(-3) * 4, places=10)
        self.assertAlmostEqual(spi.gammainc_lower_reg(0.5, 0.3), math.erf(math.sqrt(0.3)), places=10)
        self.assertEqual(spi.gammainc_lower_reg(2, 0), 0.0)

    def test_fit_recovers_parameters_and_standardises(self):
        rng = random.Random(7)
        xs = [rng.gammavariate(2.5, 40) for _ in range(4000)]
        a, b = spi.fit_gamma(xs)
        self.assertAlmostEqual(a, 2.5, delta=0.15)
        self.assertAlmostEqual(b, 40, delta=3)
        z = [spi.spi_value(x, (a, b, 0.0)) for x in xs]
        self.assertAlmostEqual(statistics.fmean(z), 0, delta=0.05)
        self.assertAlmostEqual(statistics.stdev(z), 1, delta=0.05)


class Gates(unittest.TestCase):
    def test_g1_too_few_years(self):
        self.assertEqual(spi.fit_month([10.0] * 20)[1]["failed"], "G1 baseline completeness")

    def test_g2_dry_season(self):
        vals = [0.0] * 15 + [5.0 + i for i in range(15)]
        self.assertEqual(spi.fit_month(vals)[1]["failed"], "G2 zero share")

    def test_g4_bad_fit(self):
        vals = [1.0] * 15 + [1000.0] * 15  # bimodal: gamma cannot fit
        self.assertEqual(spi.fit_month(vals)[1]["failed"], "G4 goodness of fit")

    def test_pass(self):
        rng = random.Random(3)
        params, rep = spi.fit_month([rng.gammavariate(3, 30) for _ in range(30)])
        self.assertIsNotNone(params)
        self.assertNotIn("failed", rep)


class Monthly(unittest.TestCase):
    def test_incomplete_and_negative_months_excluded(self):
        daily = {f"2001-02-{d:02d}": 1.0 for d in range(1, 29)}          # complete Feb (28 d)
        daily.update({f"2001-03-{d:02d}": 1.0 for d in range(1, 31)})     # March missing day 31
        daily.update({f"2001-04-{d:02d}": (None if d == 5 else 1.0) for d in range(1, 31)})
        totals, incomplete = spi.monthly_totals(daily)
        self.assertEqual(totals, {(2001, 2): 28.0})
        self.assertEqual(incomplete, ["2001-03", "2001-04"])

    def test_leap_year(self):
        self.assertEqual(spi.days_in_month(2024, 2), 29)
        self.assertEqual(spi.days_in_month(1900, 2), 28)
        self.assertEqual(spi.days_in_month(2000, 2), 29)

    def test_window_years_and_accumulate(self):
        self.assertEqual(spi.window_years(2003, 2, 3), {2002, 2003})
        self.assertEqual(spi.window_years(2003, 9, 6), {2003})
        totals = {(2000, m): float(m) for m in range(1, 13)}
        acc = spi.accumulate(totals, 3)
        self.assertEqual(acc[(2000, 3)], 6.0)
        self.assertNotIn((2000, 2), acc)  # needs 3 complete months


class RealDataInvariants(unittest.TestCase):
    """Runs only if the local (git-ignored) IMD extract exists."""
    RAW = os.path.join(os.path.dirname(__file__), "..", "..", "data", "raw")

    def setUp(self):
        if not os.path.exists(os.path.join(self.RAW, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv")):
            self.skipTest("IMD extract not present")

    def test_flags_are_data_driven_and_originals_unchanged(self):
        path = os.path.join(self.RAW, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv")
        before = os.path.getmtime(path)
        flags = spi.flagged_years(self.RAW)
        self.assertEqual(sorted(flags), [2002, 2003])
        daily = spi.load_series(self.RAW, "imd_centre")
        self.assertEqual(len(daily), 12784)
        self.assertEqual(os.path.getmtime(path), before)

    def test_dry_season_spi1_blocked(self):
        totals, _ = spi.monthly_totals(spi.load_series(self.RAW, "imd_centre"))
        _, out, gates = spi.compute(totals, 1)
        for m in (1, 2, 12):
            self.assertIn("failed", gates[m])
            self.assertFalse(any(k[1] == m for k in out))


class Suitability(unittest.TestCase):
    HEADER = "crop,season,factor,min,max,unit,source,source_ref,verified_on\n"

    def write(self, body):
        f = tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8")
        f.write(self.HEADER + body)
        f.close()
        self.addCleanup(os.remove, f.name)
        return f.name

    def test_rejects_unsourced_rows(self):
        with self.assertRaises(su.RequirementError):
            su.load_requirements(self.write("cropA,kharif,ph,6,8,-,,,\n"))

    def test_rejects_bad_ranges_and_factors(self):
        with self.assertRaises(su.RequirementError):
            su.load_requirements(self.write("cropA,kharif,ph,8,6,-,Doc,p1,2026-12-14\n"))
        with self.assertRaises(su.RequirementError):
            su.load_requirements(self.write("cropA,kharif,colour,1,2,-,Doc,p1,2026-12-14\n"))

    def test_assessment_explains_and_labels(self):
        reqs = su.load_requirements(self.write(
            "cropA,kharif,ph,6,8,-,Doc,p1,2026-12-14\n"
            "cropA,kharif,season_rain_mm,500,,mm,Doc,p2,2026-12-14\n"
            "cropA,kharif,irrigation,1,,flag,Doc,p3,2026-12-14\n"))
        r = su.assess(reqs, {"ph": 7.2, "season_rain_mm": 420, "irrigation": 1, "soil_source": "soil_health_card"}, "kharif")[0]
        self.assertEqual(r["status"], "partly meets")
        self.assertEqual([f["factor"] for f in r["failed"]], ["season_rain_mm"])
        self.assertEqual(r["label"], "Rule-based guidance (not an ML prediction)")
        self.assertEqual(r["soil_values"], "field-tested")
        r2 = su.assess(reqs, {"ph": 7.0}, "kharif")[0]
        self.assertEqual(r2["status"], "insufficient data")
        self.assertEqual(su.assess(reqs, {"ph": 7}, "rabi"), [])

    def test_shipped_table_has_no_unverified_rows(self):
        path = os.path.join(os.path.dirname(__file__), "..", "crop_requirements.csv")
        self.assertEqual(su.load_requirements(path), [])  # empty until verified sources are added


def synthetic_daily(seed=11, years=range(1991, 2021), zero_share=None, scale=1.0):
    """Synthetic daily rainfall: each month's total ~ gamma(3, 40), spread evenly over its days.
    zero_share: optional {month: share} of years forced to an all-zero month (deterministic)."""
    rng = random.Random(seed)
    daily, totals = {}, {}
    for y in years:
        for m in range(1, 13):
            nd = spi.days_in_month(y, m)
            t = rng.gammavariate(3, 40) * scale
            if zero_share and m in zero_share and (y - years[0]) < round(zero_share[m] * len(years)):
                t = 0.0
            totals[(y, m)] = t
            for d in range(1, nd + 1):
                daily[f"{y}-{m:02d}-{d:02d}"] = t / nd
    return daily, totals


class SyntheticSPI(unittest.TestCase):
    def test_daily_to_monthly_and_standardisation(self):
        daily, totals = synthetic_daily()
        got, incomplete = spi.monthly_totals(daily)
        self.assertEqual(incomplete, [])
        for k in totals:
            self.assertAlmostEqual(got[k], totals[k], places=6)
        _, out, gates = spi.compute(got, 1)
        self.assertTrue(all("failed" not in g for g in gates.values()))
        vals = list(out.values())
        self.assertAlmostEqual(statistics.fmean(vals), 0, delta=0.15)
        self.assertAlmostEqual(statistics.stdev(vals), 1, delta=0.15)

    def test_planted_drought_is_extreme(self):
        _, totals = synthetic_daily()
        totals[(2010, 7)] = 0.5  # far below any synthetic July
        _, out, _ = spi.compute(totals, 1)
        julys = {y: v for (y, m), v in out.items() if m == 7}
        self.assertEqual(min(julys, key=julys.get), 2010)
        self.assertLessEqual(julys[2010], -2.0)

    def test_scale_invariance(self):
        _, a = synthetic_daily(scale=1.0)
        _, b = synthetic_daily(scale=3.7)
        _, sa, _ = spi.compute(a, 3)
        _, sb, _ = spi.compute(b, 3)
        for k in sa:
            self.assertAlmostEqual(sa[k], sb[k], places=6)

    def test_monotonic_within_calendar_month(self):
        _, totals = synthetic_daily()
        acc, out, _ = spi.compute(totals, 3)
        for m in range(1, 13):
            keys = sorted((k for k in out if k[1] == m), key=lambda k: acc[k])
            vals = [out[k] for k in keys]
            self.assertEqual(vals, sorted(vals))

    def test_zero_rain_months_use_mixture(self):
        _, totals = synthetic_daily(zero_share={8: 0.2})  # 6 of 30 Augusts are dry
        _, out, gates = spi.compute(totals, 1)
        q = gates[8]["zero_share"]
        self.assertAlmostEqual(q, 0.2, places=3)
        dry = [v for (y, m), v in out.items() if m == 8 and totals[(y, m)] == 0]
        self.assertEqual(len(dry), 6)
        for v in dry:
            self.assertAlmostEqual(v, statistics.NormalDist().inv_cdf(q), places=9)

    def test_dry_season_month_blocked(self):
        _, totals = synthetic_daily(zero_share={1: 0.6})
        _, out, gates = spi.compute(totals, 1)
        self.assertEqual(gates[1]["failed"], "G2 zero share")
        self.assertFalse(any(m == 1 for (_, m) in out))

    def test_missing_day_excludes_month_and_windows(self):
        daily, _ = synthetic_daily()
        daily["2005-08-14"] = None
        totals, incomplete = spi.monthly_totals(daily)
        self.assertEqual(incomplete, ["2005-08"])
        _, s1, _ = spi.compute(totals, 1)
        _, s3, _ = spi.compute(totals, 3)
        self.assertNotIn((2005, 8), s1)
        self.assertIn((2005, 9), s1)
        for key in [(2005, 8), (2005, 9), (2005, 10)]:
            self.assertNotIn(key, s3)
        self.assertIn((2005, 11), s3)


class ProvisionalPipeline(unittest.TestCase):
    def test_categories(self):
        import run_spi_pipeline as rp
        cases = {2.0: "extremely wet", 1.5: "very wet", 1.0: "moderately wet", 0.0: "near normal",
                 -1.0: "moderate drought", -1.5: "severe drought", -2.0: "extreme drought", -0.999: "near normal"}
        for v, name in cases.items():
            self.assertEqual(rp.category(v), name, v)

    def test_end_to_end_on_synthetic_grid(self):
        import run_spi_pipeline as rp
        import shutil
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp, True)
        raw, derived = os.path.join(tmp, "raw"), os.path.join(tmp, "derived")
        os.makedirs(os.path.join(raw, "imd-gridded-rainfall"))
        cols = [f"rf_{la}N_{lo}E" for la in (15.5, 15.75, 16.0) for lo in (76.5, 76.75, 77.0)]
        series = [synthetic_daily(seed=s)[0] for s in range(9)]
        path = os.path.join(raw, "imd-gridded-rainfall", "sindhanur_3x3_daily_rainfall_mm.csv")
        with open(path, "w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["date"] + cols)
            for date in sorted(series[0]):
                vals = [s[date] for s in series]
                if date.startswith("2008"):
                    vals[4] *= 0.2  # planted centre-cell anomaly
                w.writerow([date] + [repr(v) for v in vals])
        from pathlib import Path
        before = Path(path).read_bytes()
        meta = rp.main(raw, derived)
        self.assertEqual(Path(path).read_bytes(), before)              # input untouched
        self.assertEqual(list(meta["flags"]), ["2008"])                 # anomaly flagged, not removed
        self.assertTrue(meta["status"].startswith("PROVISIONAL / EXPERIMENTAL"))
        with open(os.path.join(derived, "spi_sindhanur_PROVISIONAL.csv"), newline="") as fh:
            rows = list(csv.DictReader(fh))
        self.assertTrue(all(r["status"] == "PROVISIONAL/EXPERIMENTAL" for r in rows))
        r = next(r for r in rows if r["year"] == "2008" and r["month"] == "7")
        self.assertIn("suspect year", r["quality_notes"])
        self.assertNotEqual(r["spi_1"], "")                             # value kept, only flagged
        self.assertEqual(len(rows), 30 * 12)
        self.assertEqual(meta["coverage"]["last_observation_date"], "2020-12-31")
        self.assertEqual(meta["coverage"]["first_month"], "1991-01")


class DistrictReference(unittest.TestCase):
    PATH = os.path.join(os.path.dirname(__file__), "..", "crop_reference_raichur.csv")

    def test_reference_table_is_cited_and_district_level(self):
        rows = su.load_reference(self.PATH)
        self.assertGreater(len(rows), 30)
        self.assertTrue(all(r["geographic_level"] == "Raichur district" for r in rows))
        self.assertTrue(all(r["sindhanur_validated"] == "no" for r in rows))

    def test_sowing_lookup_uses_printed_windows_and_skips_flags(self):
        ref = su.load_reference(self.PATH)
        june = {o["crop"] for o in su.sowing_options(ref, "irrigated", 6, 2)}
        self.assertIn("Paddy", june)
        self.assertIn("Cotton", june)            # May wk1 - July wk3
        self.assertNotIn("Bengalgram (chickpea)", june)  # flagged printed 'June' value must not be used
        jan = {o["crop"] for o in su.sowing_options(ref, "irrigated", 1, 1)}
        self.assertIn("Groundnut", jan)          # December end - January middle (crosses year end)
        opts = su.sowing_options(ref, "rainfed", 10, 2)
        self.assertEqual({o["crop"] for o in opts}, {"Bengalgram (chickpea)"})
        self.assertTrue(all(o["label"].startswith("Raichur district guidance") for o in opts))

    def test_rejects_sindhanur_claim(self):
        f = tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8")
        f.write(",".join(su.REF_REQUIRED) + "\nX,kharif,irrigated,normal_sowing_window,June,6,1,6,4,"
                "CRIDA-KA10-RAICHUR-2011,7,Raichur district,yes,\n")
        f.close()
        self.addCleanup(os.remove, f.name)
        with self.assertRaises(su.RequirementError):
            su.load_reference(f.name)


if __name__ == "__main__":
    unittest.main()
