# Historical-average yield baseline

_2026-12-15. Code: `analysis/yield_baseline.py`. Status: **shown on the farmer Home page for Rice (Paddy) Kharif and Wheat Rabi, after login.**_

> **Raichur district historical proxy — not Sindhanur-specific**

## 1. What it is

It answers one question: _"What did Raichur district get per hectare in past years, and what would that mean for this much land?"_

- It is plain arithmetic on real past yields. It is **not machine learning** and **not a forecast**.
- It makes **no adjustment** for weather, soil, irrigation, variety or trend, because we have no validated factors for them.
- It is useful as a simple reference now, and as the minimum that any later model must beat.

## 2. How it is calculated

1. For each crop, season and year: `yield = production ÷ area`.
2. For each crop and season: mean, median, minimum, maximum, sample standard deviation (n − 1) and number of valid years.
3. For a farmer's land: `production = land area in hectares × historical yield`. It is shown at the mean, the median, and the lowest and highest past yields. 1 acre = 0.404685642 ha.

| Rule | Why |
|---|---|
| Every year counts equally | The question is about a typical year, not a typical hectare |
| Missing years stay missing and are listed | Nothing is imputed |
| Invalid years are excluded, with the reason | Missing values, zero area, zero production, conflicting duplicates, reported yield that does not match, impossible yield |
| Unknown or mixed units stop the calculation | Tonnes and bales must never be averaged together |
| Fewer than 3 valid years: statistics only, no production estimate | One or two years show no usable spread |
| Warnings below 10 years, and below 1,000 ha median district area | Few years or few farms make an average unstable |

The limits 3, 10 and 1,000 ha are our own judgement, not statistical laws. They are constants at the top of the file.

## 3. Results (2014-15 to 2022-23)

| Crop | Season | Years | Mean | Median | Min | Max | SD | Unit | Note |
|---|---|---|---|---|---|---|---|---|---|
| Rice | Kharif | 9 | 3.40 | 3.28 | 2.68 | 4.02 | 0.49 | t/ha | Largest series in tonnes |
| Cotton (lint) | Kharif | 9 | 2.89 | 2.75 | 1.77 | 4.29 | 0.75 | **bales/ha** | |
| Cotton (lint) | Rabi | 5 | 0.84 | 0.80 | 0.59 | 1.20 | 0.23 | **bales/ha** | |
| Maize | Kharif | 9 | 4.49 | 5.12 | 1.27 | 7.60 | 2.20 | t/ha | Small area, very unstable |
| Maize | Rabi | 9 | 3.86 | 3.83 | 2.49 | 5.82 | 0.92 | t/ha | Small area |
| Groundnut | Kharif | 9 | 1.07 | 1.14 | 0.55 | 1.35 | 0.25 | t/ha | Small area |
| Ragi | Kharif | 5 | 1.49 | 1.43 | 1.20 | 1.75 | 0.25 | t/ha | Very small area |
| Ragi | Rabi | 4 | 1.42 | 1.40 | 1.34 | 1.54 | 0.09 | t/ha | Very small area |
| Other Kharif pulses | Kharif | 5 | 0.69 | 0.74 | 0.50 | 0.83 | 0.14 | t/ha | Only 2–94 ha |
| Other Rabi pulses | Rabi | 4 | 0.59 | 0.60 | 0.42 | 0.75 | 0.16 | t/ha | Only 2–57 ha |
| Wheat | Rabi | 8 | 0.84 | 0.87 | 0.40 | 1.30 | 0.27 | t/ha | 2015-16 onwards; only 25–416 ha |
| Rice | Rabi | **1** | 2.66 | 2.66 | 2.66 | 2.66 | – | t/ha | No estimate given |
| Groundnut | Rabi | **1** | 2.18 | 2.18 | 2.18 | 2.18 | – | t/ha | No estimate given |

## 4. How to read the uncertainty

- **Minimum to maximum** is what happened before. It is not a confidence interval, and a future year can fall outside it.
- **Standard deviation** shows how much the district average moved from year to year. A single farm varies more.
- **Number of years** is at most 9, so even the average is uncertain.
- **A small standard deviation does not mean good data.** Ragi Rabi has the smallest one, from 4 years and a few dozen hectares.

## 5. Two unit traps

- **Rice is not paddy.** The app uses "Paddy"; the dataset says "Rice". Official rice figures are normally milled rice, which weighs less than harvested paddy, but the file does not say which it is. The offline script therefore refuses "Paddy" with an explanation. The app shows "Rice (Paddy)", keeps the dataset's Rice figures and units, and prints this warning next to them. No conversion factor is used anywhere.
- **Cotton is lint in bales.** Farmers sell seed cotton (kapas). The file gives no weight per bale, so nothing is converted to tonnes or quintals.

## 6. How to run it

From `Apex-OrbitalX/` (standard library only):

```
backend\.venv\Scripts\python.exe analysis\yield_baseline.py
backend\.venv\Scripts\python.exe analysis\yield_baseline.py --crop Rice --season Kharif --area 2.5 --area-unit acres
backend\.venv\Scripts\python.exe analysis\yield_baseline.py --write
```

It reads `raichur_crop_production_long.csv` and `Wheat.xls` from `data/raw/crop-yield/`. `--file` (repeatable) uses other files instead. `Wheat.xls` is an HTML report from the crop portal, read by `analysis/des_report.py`. The same crop, season and year in two files counts once if identical, and is excluded if the values differ.

`--write` saves `historical_yield_baseline.json` and `.csv` in `data/derived/yield/baseline/` (git-ignored). The raw file is only read.

Tests: `analysis\tests\test_yield_baseline.py` (20) and `analysis\tests\test_des_report.py` (14). Invented numbers are used only in temporary test files.

## 7. In the app

```
raw files -> analysis/yield_baseline.py --write -> data/derived/yield/baseline/*.json
        -> backend/crop_yield.py (checks, 3 crops only) -> GET /api/yield/baseline -> Home page panel
```

| Part | File |
|---|---|
| Service: checks the file, keeps the crops in scope, calculates land × yield | `backend/crop_yield.py` |
| Login-protected endpoint | `backend/main.py` |
| Response check and land-area check | `frontend/src/lib/yieldBaseline.js` |
| Panel "Historical yield (district average)" on Home | `frontend/src/components/widgets/YieldBaselinePanel.jsx` |

**Endpoint:** `GET /api/yield/baseline?area=2.5&unit=acres`
- `area` is optional: above 0, up to 10,000. `unit` is `acres` (default) or `hectares`.
- Each season lists every year used (`years`) and every year without data (`yearsWithoutData`).
- Browsers must not reuse an old reply (`Cache-Control: private, no-cache`), so new records show after a page refresh.
- No valid login: 401. Bad area or unit: 422. File missing or invalid: 503 with a general message.

**What the farmer sees, in this order:**
1. The district label, then crop, season, land area and unit. Area accepts plain numbers only: empty, 0, negative, text and `1e3` are refused with a message.
2. **Indicative Production Estimate**: the land in acres and hectares, and production at the mean, the median and the lowest to highest past yield. It says it is not a forecast.
3. **Past yields recorded in Raichur district**: mean, median, range, number of years and each year covered.
4. Reasons why one farm can differ, the Rice note, the source and its permission status.

**Crop scope in the estimator:** Paddy, Wheat, Sugarcane. The server removes everything else, so ragi, pulses, cotton and the others never reach the browser.

| Crop | Now | Shown |
|---|---|---|
| Rice (Paddy), Kharif | 9 years | Mean, median, range, number of years, total production |
| Rice (Paddy), Rabi | 1 year | "Not enough records for this season" |
| Wheat, Rabi | 8 years | The same, plus a warning that very little wheat is grown in the district |
| Sugarcane | No records | "Historical data unavailable"; marked "(not available)" in the list. No other crop is used instead |

- A crop becomes available by itself once the dataset has 3 or more valid years in tonnes. Check the source of any new records first.
- **Summer paddy** is common in Sindhanur but is not in the team's file. It must not be read from the Kharif or Rabi figures.
- **After changing the raw file,** run `analysis\yield_baseline.py --write` again. The backend picks up the new file without a restart.
- **On a new machine,** the derived file does not exist (git-ignored), so the panel says the data is not available until that command has run.

Tests: `backend/tests/test_yield_api.py` (19) and `frontend/tests/yieldBaseline.test.mjs` (8, run from `frontend/` with `node --test tests/yieldBaseline.test.mjs`; no package needed).

## 8. Source, attribution and permission

**Status: permission for public reuse has NOT been obtained.** The panel says so next to the source.

- **Source:** crop production statistics of the Directorate of Economics and Statistics (DES), Ministry of Agriculture and Farmers Welfare, Government of India. Portal: https://data.desagri.gov.in/website/crops-apy-report-web
- **How sure we are:** the team's file does not name its source. We inferred it from identical values (52 of 70 entries compared, including all Kharif rice years). The team should confirm it.
- **`Wheat.xls`** does not name its source either. It has the structure of a DES portal report (table id `apyreport`); its values were not compared with the portal. The same terms are assumed.
- **Terms** (https://desagri.gov.in/website-policies/, read 2026-12-15): free reproduction "after taking proper permission by sending a mail", reproduced accurately, not in a misleading context, with the source prominently acknowledged.

**Before any public launch:**
1. Email DES and ask for permission. Save the reply.
2. Record it in `data/raw/crop-yield/SOURCES.md` and here.
3. Only then change `reuse_permission` in `backend/crop_yield.py` and its translations.
4. Keep the attribution line on every screen that shows these figures.

If permission is refused, remove `<YieldBaselinePanel />` from `Home.jsx` and the endpoint from `main.py`. Nothing else depends on them.
