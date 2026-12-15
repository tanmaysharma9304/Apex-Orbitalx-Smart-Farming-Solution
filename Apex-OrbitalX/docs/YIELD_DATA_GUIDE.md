# Crop-yield data: how to place, validate and train

For the data collection team. Read this before adding any file. Last updated 2026-12-15.

## 1. What we need

**Raichur district** crop statistics: area and production per crop, season and year.

- **At least 20 years** between 1991 and 2025, because the IMD weather record starts in 1991.
- Each crop × season needs its own 20 years.

These are **district** figures. They do not describe Sindhanur Taluk, and the pipeline will never label them as Sindhanur data.

| Source | What to download | Licence / terms |
|---|---|---|
| **data.gov.in** (DES) "District-wise, season-wise crop production statistics from 1997" | The full CSV, or the Karnataka subset. Columns: `State_Name, District_Name, Crop_Year, Season, Crop, Area, Production` (± `Yield`) | Government Open Data License – India (attribution). The page links directly to `https://aps.dac.gov.in/APY/apy.csv` (about 15 MB) and marks it neither restricted nor registered-only, so a login is probably not needed. That server timed out from our network: try another one. |
| **DES portal** [crops-apy-report-web](https://data.desagri.gov.in/website/crops-apy-report-web) | Karnataka → Raichur, 1997-98 to 2022-23. **All 26 years exist** for the main crops (see `YIELD_MODEL_REPORT.md` §2.1). Prepare it as one row per crop × season × year, in the layout of §2.1 below | Free to reproduce, but the [website policy](https://desagri.gov.in/website-policies/) asks for **permission by email first**, and for the source to be acknowledged. Keep the reply and note it in `SOURCES.md` |
| **ICRISAT District Level Data** (data.icrisat.org/dld) | Karnataka **apportioned** crop area and production, plus the crop-wise **irrigated area** table if offered | Read and accept ICRISAT's terms yourself; record them in `SOURCES.md` (§2) |

Also useful, if available:
- **Taluk-level** statistics for Sindhanur, from the District Statistical Office or the Agriculture Department. Keep them in a separate file with a taluk column. The pipeline reports taluk rows separately and never mixes them with district rows.
- **Canal-release data** (Tungabhadra Board / TLBC) by season. Not yet used, but needed for a meaningful irrigated-paddy model.

## 2. Where to put files

```
Apex-OrbitalX/data/raw/crop-yield/        (git-ignored; never committed)
    des_apy_<downloaded-YYYY-MM-DD>.csv
    icrisat_dld_karnataka_<YYYY-MM-DD>.csv
    icrisat_dld_irrigation_<YYYY-MM-DD>.csv
    SOURCES.md      <- URL, download date, licence/terms, who downloaded it
```

Rules:
1. **Save the file exactly as downloaded.**
   - Do not open and re-save it in Excel: that can change dates, numbers and encoding.
   - Do not delete rows, fix values, or rename crops or districts.
   - The pipeline only reads originals and records each file's SHA-256.
2. One CSV per download. A second download of the same data is fine: exact duplicates are detected and kept once.
3. Never put invented, estimated or "filled-in" numbers in this folder.
   - The training script refuses any file named `*synthetic*`.
   - Test fixtures live only in `analysis/tests/fixtures/`.
4. Other formats (Excel, PDF) are listed but not read. Export to CSV only if the source has no CSV, and note that in `SOURCES.md`.

### 2.1 The team's prepared layout

`raichur_crop_production_long.csv` is accepted as it is. Keep exactly these columns for future years:

```
state,district,taluk,crop,season,agricultural_year,area_hectares,production_value,production_unit,reported_yield,yield_unit
Karnataka,Raichur,,<crop>,<season>,2014 - 2015,<ha>,<value>,tonnes,<t/ha>,tonnes_per_hectare
```

- Leave `taluk` blank for district figures.
- `2014 - 2015` becomes crop year 2014. A range that is not two consecutive years is refused.
- The unit must be stated: `tonnes` + `tonnes_per_hectare`, or `bales` + `bales_per_hectare`. Bales are kept as bales and excluded from training, never converted.
- The file may overlap with a data.gov.in file. Equal years count once; years that disagree are excluded and listed.

### 2.2 Importing a new bundle (folder or ZIP)

```
backend\.venv\Scripts\python.exe analysis\import_bundle.py <folder-or-zip>            (dry run)
backend\.venv\Scripts\python.exe analysis\import_bundle.py <folder-or-zip> --apply
backend\.venv\Scripts\python.exe analysis\bundle_data.py                              (checks every file)
```

- An empty or damaged ZIP is refused before extraction.
- Nothing is ever overwritten: if a file with the same name and different content exists, the whole import stops.
- Every copy is verified by SHA-256 and recorded in `data/raw/team-bundle/IMPORT_<time>.json`.

## 3. Validate (no extra packages needed; does not modify anything)

From the `Apex-OrbitalX` folder:

```
backend\.venv\Scripts\python.exe -I analysis\validate_yield_data.py
```

It writes three files to `data/derived/yield/validation/`:
- `yield_validation.md`: readable summary. Start here.
- `yield_validation.json`: full details: every excluded year with its reason, warnings, outliers, feature availability.
- `yield_clean.csv`: normalised valid rows, a derived copy. The originals stay untouched.

| Exit code | Meaning |
|---|---|
| 0 | At least one crop × season is ready for training |
| 1 | No CSV found in `data/raw/crop-yield/` |
| 2 | Files found, but no series is ready (reasons are listed) |
| 4 | An original file changed during inspection: stop and investigate |

What it checks:

| Check | What happens |
|---|---|
| Layout | Recognised: DES/data.gov.in, ICRISAT DLD, the team's prepared layout (§2.1). Anything else: "UNRECOGNISED", skipped. |
| Geography | Keeps Karnataka / Raichur rows. Reports name variants, other states and districts, Koppal (split from Raichur in 1997; excluded), and taluk columns (taluk rows kept separate). |
| Missing values | Counted per column. A year with missing area or production is excluded and listed. |
| Duplicates | Exact duplicates are kept once. ICRISAT tables for the same crop and year are merged. **Conflicting** values exclude that year. |
| Units | Yield = production ÷ area (kg/ha). A reported yield must match in kg/ha or t/ha within 5 %. Yields outside 10–20,000 kg/ha or areas over 2 million ha are flagged as unit errors. **Cotton, coconut, jute and mesta are blocked**, because DES reports them in bales or nuts. Cotton is confirmed: bales and bales/hectare. |
| Boundary | DES years ≤ 1997 are warned about (Koppal split). |
| Outliers | Robust z-score > 4 on yield level and on year-to-year change: **reported, not removed**, because a drought year is real. |
| Gaps | Missing years inside each series are listed. |
| Features | Season rainfall, longest dry spell, heat days ≥ 35 °C, Tmax/Tmin means (IMD), irrigated share (ICRISAT only), log area, SoilGrids (constant, so dropped). Flagged rainfall years 2002–03 are excluded. |
| Readiness | ≥ 20 usable years, ≥ 13 development years, verified units, ≥ 1 available feature. |

## 4. Train (only after validation shows ✅ ready)

Training needs numpy, scikit-learn and xgboost. On the owner's machine those are in the main Python 3.14 (started with `py -3.14`), **not** in `backend\.venv`. Nothing needs to be installed.

```
py -3.14 -I analysis\train_yield_model.py
```

Options:
- `--pooled`: one model across all ready series, with crop and season as one-hot features.
- `--features season_rain_mm heat_days_tmax_ge_35`: override the fixed feature priority.
- `--test-years 5`: size of the held-out test set.

What it does:
- **Split by year**: the last 5 years are a held-out test set, used once.
- Earlier years go through rolling-origin validation. Each validation year is predicted from earlier years only.
- Trend, scaling and hyper-parameters are fitted on training years only.
- Compared: trend, mean and persistence baselines; Ridge, Random Forest and XGBoost.
- Reported: MAE, RMSE and R² for validation and test.
- The model is chosen on **validation** metrics, and only if it beats the trend baseline. It is then saved to `data/derived/yield/models/` (`.pkl` plus `.json` with metrics, input SHA-256 and library versions).
- Summary: `data/derived/yield/yield_training_summary.json`.

Every output is labelled **"Raichur district estimate - not a Sindhanur or field-level prediction"**.

Nothing goes into the app until the owner reviews the results.
