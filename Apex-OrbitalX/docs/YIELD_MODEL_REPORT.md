# Apex OrbitalX: Crop yield model report

_2026-12-14, updated 2026-12-15. Phase 3, first ML model. Status: **NOT TRAINED — insufficient real data (9 years; 20 needed).** Pipeline ready; see `YIELD_DATA_GUIDE.md`._

## 1. Summary

- **Real Raichur data now covers 9 crop years** (2014-15 to 2022-23, from the project team). The gate needs 20, so no yield model has been trained. No training samples were invented.
- **A longer official record exists:** 26 years, 1997-98 to 2022-23 (§2.1). It has not been added, because its terms ask for permission first.
- The training pipeline `analysis/train_yield_model.py` is ready and tested. It will train as soon as `data/raw/crop-yield/` holds at least 20 usable years.
- Any future model will be a **Raichur district estimate**, never a Sindhanur or field-level prediction (§6).

## 2. Dataset audit (step 1)

| Source | Coverage | Status (checked 2026-12-14) | Usable? |
|---|---|---|---|
| **DES / data.gov.in** "District-wise, season-wise crop production statistics" | All Indian districts, by crop × season × year, from 1997 | **Corrected 2026-12-15:** we first wrote that a login is needed. The page metadata links directly to `https://aps.dac.gov.in/APY/apy.csv` (about 15 MB) and marks it neither restricted nor registered-only. Units: hectares and tonnes. Licence shown on the page: Government Open Data License – India. | ⛔ Not downloaded: that server times out from our network |
| **DES portal** (data.desagri.gov.in) | Same publisher; Raichur 1997-98 to 2022-23 | Works, no login seen. Policy: permission by email before reproduction | 🟡 Verified on screen only (§2.1) |
| **Team file** `raichur_crop_production_long.csv` | Raichur, 2014-15 to 2022-23, 70 entries | In `data/raw/crop-yield/` | ✅ Readable, but too short |
| **ICRISAT District Level Data** | Districts, 1966–2017+, annual crop totals; "apportioned" series corrects for district splits | Connection timed out (also refused earlier) | ⛔ |
| **APY portal** (aps.dac.gov.in) | Same DES statistics | Connection timed out | ⛔ |
| **UPAg** (upag.gov.in) | DES statistics | Loads, but JavaScript-only with no automated access | ⛔ |
| ICAR-CRIDA Raichur contingency plan (2011, local) | Raichur, one **4-year average (2005–08)** per crop | Local PDF | ⛔ One value per crop is not a time series |
| Farm-level yields from the app | Sindhanur fields | Do not exist yet (Phase 4 database work) | ⛔ |

Search of this machine on 2026-12-14: no yield, APY or ICRISAT files. The team's bundle arrived afterwards.

### 2.1 Is there a Raichur record back to 1997? Yes (checked 2026-12-15)

One on-screen report was requested from the DES portal (Raichur; 9 crops; Kharif, Rabi and Summer; 1997-98 to 2022-23). It was used only to check coverage. **None of its values were added to the project.**

| Crop and season | Years with data (of 26) |
|---|---|
| Rice Kharif, rice Summer, jowar Rabi, maize Kharif, bajra Kharif, groundnut Kharif, tur Kharif | 26 |
| Gram Rabi, sunflower Kharif, sunflower Rabi | 25 |
| Jowar Kharif | 23 |
| Cotton Kharif (in bales) | 20 |
| Maize Rabi | 19 |
| Rice Rabi | 3 |

- **Units:** hectares, tonnes and tonnes/hectare; cotton in bales and bales/hectare.
- **Agreement:** the 52 team entries that could be compared are identical to the portal. The other 18 (ragi, "other pulses") were not queried.
- **Sparse values:** some long series cover only a few dozen to a few hundred hectares (for example maize Summer), and rice Summer fell to about 6,000 ha in 2002-03 and 2003-04. Year counts alone do not make a series good.
- **Usable years:** 2002 and 2003 are excluded because of the rainfall flags, so a 26-year series gives **at most 24**. That is above the 20-year gate, but the validator must confirm it on the real file.
- **Terms:** https://desagri.gov.in/website-policies/ allows reproduction free of charge "after taking proper permission by sending a mail", with the source acknowledged.
- **data.gov.in metadata** gives the period as 1997 to 1998 only, although the title says "from 1997". The real end year of that file is unverified.

## 3. Sample count, missing values, target quality, features (step 2)

| Check | Result |
|---|---|
| Yield records for Raichur | **70** (12 crop × season series, at most 9 years each) |
| Missing values / target quality | No missing area or production. All 56 tonnes entries agree with production ÷ area. The 14 cotton entries are in bales, so they are blocked. |
| Features available | ✅ 1991–2025 from IMD: season rainfall and longest dry spell (0.25° grid, mean of the 3×3 cells around Sindhanur), and season mean Tmax (4 IMD 1° cells covering Raichur). Two caveats: 2002–03 rainfall is suspect, and the rainfall cells cover only the Sindhanur part of the district. |

## 4. Training result (steps 3–6)

**No training was run.** The read-only validator on the team's file (2026-12-15):

```
Files: 1 | series: 12 | ready: 0 | originals unchanged: True
exit code 2   (longest series: 9 usable years, 20 needed)
```

There are no real MAE, RMSE or R² values to report, and no model or preprocessing file was saved.

## 5. Prepared pipeline (no real training yet)

| Module | Role | Needs |
|---|---|---|
| `analysis/yield_data.py` | Read DES / ICRISAT CSVs read-only (SHA-256). Raichur-only filtering; Koppal and taluk rows kept apart. Missing values, duplicates (exact / merged / conflicting), unit checks, sanity bounds, 1997 boundary warning, outliers (reported, not removed), gaps | stdlib |
| `analysis/yield_features.py` | Season rainfall, longest dry spell, heat days ≥ 35 °C, Tmax/Tmin means (IMD); irrigated share (ICRISAT only); log area; SoilGrids (constant, so dropped). Flagged years 2002–03 excluded. Availability check plus **fixed-priority** selection, never chosen by looking at the target | stdlib (reuses `spi.py`) |
| `analysis/validate_yield_data.py` | Inspects incoming files, never modifies them (hash before/after). Writes `yield_validation.md/.json` and `yield_clean.csv` | stdlib |
| `analysis/train_yield_model.py` | Gate → chronological split → validation → test → save | numpy, scikit-learn, xgboost |

**Training workflow:**
- **Gate:** ≥ 20 usable years, verified units, ≥ 1 available feature. Features are capped at one per 10 development years (1–4).
- **Split by year:**
  - The last 5 years form the held-out **test** set, used once.
  - The earlier **development** years go through rolling-origin **validation**, with a first training window of 10 years.
  - In pooled mode, all crops of a year sit on the same side of every split.
- **Fitted on training rows only:** the per-series technology trend, scaling, one-hot categories and hyper-parameters (small grids).
- **Compared:** trend, training-mean and persistence baselines, plus Ridge, Random Forest and XGBoost (on trend residuals).
- **Metrics:** MAE, RMSE and R² for validation and test.
- **Model choice:** made on **validation** only, and only if the model beats the trend baseline on MAE and RMSE. It is saved as a `.pkl` (pipeline, trend, features, categories, label) plus a `.json` (metrics, input SHA-256, versions, configuration).
- **Real data only:** files named `*synthetic*` or in a tests/fixtures folder make the CLI exit 4.

**Expectation:** with about 20–28 district years per crop, RF and XGBoost will probably not beat Ridge or the trend; the pipeline will say so.

## 6. District-level vs Sindhanur-specific

- DES and ICRISAT publish **one number per district**. A trained model will predict **Raichur district average yield**, labelled "Raichur district estimate - not a Sindhanur or field-level prediction" in every output.
- It **must not** be shown as a Sindhanur forecast:
  - Sindhanur is largely canal-irrigated (Tungabhadra Left Bank Canal).
  - Paddy there depends on canal releases, which we have no data for.
  - Much of the district is rainfed.
- **Sindhanur-specific or field-level yield** needs farm-season records collected by the app (Phase 4 schema, needs approval). That means a few hundred records before RF or XGBoost are justified.

## 7. Exactly what is missing (owner action)

1. **Raichur district crop statistics**, one of:
   - **data.gov.in:** open https://www.data.gov.in/resource/district-wise-season-wise-crop-production-statistics-1997 from another network. Download the CSV and save it unchanged as `data/raw/crop-yield/des_apy.csv`. Licence: GODL-India, with attribution.
   - **DES portal:** email DES for permission, then export Raichur 1997-98 to 2022-23 and prepare it as in `YIELD_DATA_GUIDE.md` §2.1.
   - **ICRISAT DLD:** https://data.icrisat.org/dld/. Register, read the terms, and download the **apportioned** Karnataka file into `data/raw/crop-yield/`.
2. **Minimum content:** area and production per crop × season × year for Raichur, at least 20 years overlapping 1991–2025 (DES 1997–2020s gives about 25).
3. **Units:** cotton is confirmed to be in bales. The weight of a bale must be documented from the source before cotton can be modelled.
4. **Canal-release data** (TLBC / Tungabhadra Board, by season), to make an irrigated-paddy model meaningful. Optional, but important.
5. Then run:
   `python analysis/train_yield_model.py` with a Python that has numpy, scikit-learn and xgboost. This machine's main Python 3.14.3 has numpy 2.4.6, scikit-learn 1.9.0 and xgboost 3.4.1; the backend `.venv` does not, and nothing was installed.

## 8. Tests

`analysis/tests/test_yield_model.py`:
- **22/22 pass** with the system Python (scikit-learn/XGBoost).
- **22 pass, 6 skipped** in `backend/.venv` (training tests need those libraries).

All test yields are **synthetic**: small files in `analysis/tests/fixtures/yield/` (README says so) or series generated in temporary folders. They test code, never train a real model, and are never written to `data/`.

Covered:
- Layout detection; geographical coverage; taluk separation; missing values.
- Duplicates (exact, conflicting, ICRISAT merge); unit checks (t/ha vs kg/ha, cotton blocked, sanity bounds); boundary warning; outliers kept.
- Validator leaves originals unchanged and returns the right exit codes.
- Feature arithmetic against manual sums; flagged-year exclusion; constant soil dropped; fixed-priority selection and cap; gate.
- Chronological split; **no lookahead** (changing test-year targets leaves validation and model choice unchanged; a fold never sees later years); pooled split by year; end-to-end in test mode (label `TEST FIXTURE`); the real CLI refuses synthetic input; test mode cannot write into `data/`.

**Added 2026-12-15:** `analysis/tests/test_dataset_bundle.py`, 24/24 in both Pythons. It covers the prepared layout, the other bundle files, safe import, and the real files (read-only). See `PHASE3_PROGRESS.md`.

Existing analysis tests: 27/27. No app, frontend or authentication change; nothing installed; nothing committed.
