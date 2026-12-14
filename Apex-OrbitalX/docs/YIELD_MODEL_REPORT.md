# Apex OrbitalX: Crop yield model report

_2026-12-14 (pipeline prepared the same day). Phase 3, first ML model. Status: **NOT TRAINED — insufficient real data.** Pipeline ready; see `YIELD_DATA_GUIDE.md`._

## 1. Summary

- **No real crop-yield data is available**, so no yield model has been trained. No training samples were invented.
- The training pipeline `analysis/train_yield_model.py` is ready and tested. It runs as soon as Raichur crop statistics are placed in `data/raw/crop-yield/`.
- Any future model will be a **Raichur district estimate**, never a Sindhanur or field-level prediction (§6).

## 2. Dataset audit (step 1)

| Source | Coverage | Status (checked 2026-12-14) | Usable? |
|---|---|---|---|
| **DES / data.gov.in** "District-wise, season-wise crop production statistics" | All Indian districts, by crop × season × year, from 1997 | The page loads, but download needs a data.gov.in login (or a personal API key). Licence: Government Open Data License – India (use allowed with attribution). | ⛔ Not downloaded: login or registration is the owner's decision |
| **ICRISAT District Level Data** | Districts, 1966–2017+, annual crop totals; "apportioned" series corrects for district splits | Connection timed out (also refused earlier) | ⛔ |
| **APY portal** (aps.dac.gov.in) | Same DES statistics | Connection timed out | ⛔ |
| **UPAg** (upag.gov.in) | DES statistics | Loads, but JavaScript-only with no automated access | ⛔ |
| ICAR-CRIDA Raichur contingency plan (2011, local) | Raichur, one **4-year average (2005–08)** per crop | Local PDF | ⛔ One value per crop is not a time series |
| Farm-level yields from the app | Sindhanur fields | Do not exist yet (Phase 4 database work) | ⛔ |

Search of this machine (project, Desktop, Downloads, Documents): no yield, APY or ICRISAT files.

## 3. Sample count, missing values, target quality, features (step 2)

| Check | Result |
|---|---|
| Yield records for Raichur | **0** |
| Missing values / target quality | Cannot be assessed without data. The script checks them automatically (§5). |
| Features available | ✅ 1991–2025 from IMD: season rainfall and longest dry spell (0.25° grid, mean of the 3×3 cells around Sindhanur), and season mean Tmax (4 IMD 1° cells covering Raichur). Two caveats: 2002–03 rainfall is suspect, and the rainfall cells cover only the Sindhanur part of the district. |

## 4. Training result (steps 3–6)

**Not run on real data.** Real run (`python analysis/train_yield_model.py`):

```
Yield files: 0 | Raichur records: 0 | crop x season series: 0
INSUFFICIENT DATA - no model trained. Nothing was fabricated. See yield_audit.json.
exit code 3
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
   - **data.gov.in:** log in at https://www.data.gov.in/resource/district-wise-season-wise-crop-production-statistics-1997. Download the CSV and save it unchanged as `data/raw/crop-yield/des_apy.csv`. Licence: GODL-India, with attribution.
   - **ICRISAT DLD:** https://data.icrisat.org/dld/. Register, read the terms, and download the **apportioned** Karnataka file into `data/raw/crop-yield/`.
2. **Minimum content:** area and production per crop × season × year for Raichur, at least 20 years overlapping 1991–2025 (DES 1997–2020s gives about 25).
3. **Units:** confirm cotton production units (bales of 170 kg?) from the source, if cotton should be modelled.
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

Existing analysis tests: 27/27. No app, frontend or authentication change; nothing installed; nothing committed.
