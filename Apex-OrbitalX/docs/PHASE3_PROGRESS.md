# Apex OrbitalX: Phase 3 progress (data infrastructure and ML feasibility)

_Last updated: 2026-12-14. Read `PHASE2_PROGRESS.md` first: its ground rules still apply (Sindhanur only, no fake data presented as real, no schema change or package install without approval, never commit `.env`, ask before committing)._

## Status

| Step | Status |
|---|---|
| 1. Weather API migration (Open-Meteo behind FastAPI) | ✅ Done, approved by owner |
| 2. Agricultural dataset inspection | 🟡 Rainfall/weather/soil inspected (`DATASET_INSPECTION.md`); yield and NDVI need owner action; SPI not yet validated |
| 3. ML feasibility and architecture | ✅ Approved by owner. Follow-up done: rainfall series chosen, quality-gated SPI (provisional), IMD temperature, suitability engine (table empty) |
| 4. Model development | 🟡 Provisional SPI implemented (PROVISIONAL/EXPERIMENTAL). Yield model: pipeline ready and tested, **not trained: real data covers 9 years, 20 needed** (`YIELD_MODEL_REPORT.md`) |
| 5. Frontend integration | 🟡 Provisional SPI shown on a separate dashboard page, labelled PROVISIONAL / EXPERIMENTAL; not validated, no alerts. Awaiting owner review |

## Step 1: Weather API migration ✅

**What changed:** the React app no longer calls Open-Meteo. It calls `GET /api/weather/forecast` on our backend, which fetches, validates and caches the forecast.

Backend:
- `backend/weather.py` (new) holds `WeatherService` and `parse_forecast`.
  - httpx with a 10 s timeout (5 s to connect).
  - **Validation:**
    - The upstream grid point must be within 0.25° of Sindhanur.
    - Daily arrays must have equal lengths, dates must be `YYYY-MM-DD`, and there can be at most 17 days.
    - Every value must be in a plausible range (for example temperature −10…60 °C, rain chance 0–100 %); anything outside or of the wrong type becomes `null`.
    - **No value is ever filled in or invented.**
  - **Cache:** 30 min, shared by all farmers. A lock means concurrent requests on a cold cache make **one** upstream call.
  - **Failure:** if Open-Meteo fails and the cached copy is under 6 h old, the backend returns it with `stale: true`. Otherwise it returns **503** with `Retry-After: 60` and the message "Live weather is unavailable right now." Internal error details are only logged.
- `backend/main.py` adds `GET /api/weather/forecast`:
  - It **requires a logged-in farmer** (401 otherwise), so the endpoint can't be used as an open proxy.
  - It takes no parameters, so the location is fixed to Sindhanur.
  - It sends `Cache-Control: private, max-age=300`.
  - The JSON uses camelCase keys (`tMax`, `rainChance`, `fetchedAt`…), the same shape the dashboard already used.
- `backend/config.py` adds `SERVICE_LATITUDE` (15.77), `SERVICE_LONGITUDE` (76.76) and `SERVICE_TIMEZONE`. These must match `frontend/src/config/location.js`.
- `backend/requirements.txt`: httpx (already pinned and installed) is now a **runtime** dependency, used for the Open-Meteo calls. **No new package.**

Frontend:
- `lib/openMeteo.js` now holds `fetchSindhanurForecast(token, signal)`, which calls the backend, and `normalizeForecast` (type checks and `fetchedAt` → Date, keeping `null`s). There is no Open-Meteo URL left in `src/`.
- `api.js`: `apiRequest` accepts an abort `signal`; a cancelled request is not reported as a network error.
- `context/ForecastContext.jsx` sends the farmer's token. A 401 ends the session with the "session expired" message, using `expireSession`, newly added to the auth context in `App.jsx`.
- When the backend serves a cached copy, the weather panel shows "Older saved copy: the live update failed." next to the real update time (hi/kn added, `[new]`).
- `WidgetStatus` no longer repeats the 503 message twice.

Tests (2026-12-14):
- **New backend suite, 27/27** (`test_phase3_weather.py`, mocked upstream plus a live call):
  - 401 without a token or with a bad token; 200 shape; Sindhanur location; cache header.
  - Upstream parameters are fixed; query parameters can't change the location.
  - The cache serves repeat requests and refetches after 30 min; 5 concurrent requests make 1 upstream call.
  - Out-of-range or wrong-type values become `null`; a missing column becomes `null`s.
  - HTTP 500, invalid JSON, no daily data, wrong location, length mismatch, malformed date and timeout all give 503.
  - A stale copy is served up to 6 h, then 503; when upstream recovers, the response is fresh again.
  - Live call: 16 days.
- Phase 1 auth suite: **44/44**. Frontend logic: **33/33** (Step 2b test updated, since forecast parsing moved to the backend) and **34/34** (Step 2c).
- `oxlint` clean; `vite build` ok.
- Headless Edge against the test API (rollback DB), 0 console errors in every run:
  - **Step 2b Home: 8/8.**
  - **Step 2c pages: 39/39.**
  - **Verification: 8/10.** Isolation, UI login/logout, wrong password, Retry recovery and link audit pass. The 2 remaining jobs reload the page mid-script, a known test-harness artifact; those dark-mode and Hindi checks passed in the separate preferences run.
  - Error states were tested by blocking `/api/weather/*` in the browser.
  - **The browser contacted only the app, our API and Google Fonts. It no longer contacts `api.open-meteo.com`.**
- Afterwards the reference HTML and the root `index.html` are unchanged. The DB has 2 farmers. None are test accounts (the extra one, `farmer_id` 14, was registered outside these tests, most likely during the owner's manual testing).

Limitations:
- The cache is **in memory**: one process only, emptied on restart. With several workers, each keeps its own cache (fine at MVP scale).
- Not browser-tested: a forecast 401 while `/me` still succeeds, and the stale banner. Both are covered by backend tests and simple code paths only.
- Open-Meteo is a model forecast, not station observations, and is still labelled LIVE · Open-Meteo. The risk levels on top of it remain rule-based ESTIMATEs.

## Step 2: Dataset inspection 🟡 (updated 2026-12-14)

Full report: **`docs/DATASET_INSPECTION.md`**. Data is in `Apex-OrbitalX/data/raw/` and `data/derived/` (both git-ignored). Scripts are in `Apex-OrbitalX/analysis/` (standard library only, not used by the app).

- ✅ **IMD 0.25° gridded rainfall, 1991–2025:**
  - 35/35 years, 890.5 MB downloaded; exact sizes and layout checks pass.
  - SHA-256 identical across two downloads; 0 missing; 420/420 months.
  - Lossless 3×3 extract around Sindhanur. The full-India file is kept for 2024 only; the other years are re-downloadable and checksummed.
- ✅ **Sindhanur cell vs. neighbours:** usually consistent (median 1.06× its neighbours), but **2002–03 are suspect** (0.37× and 0.45×; similar dips occur in another cell in 1998–99). The 3×3 mean is a separate comparison file and is **not** assumed to be more accurate.
- ✅ ERA5 (676 mm/yr) and NASA POWER (629 mm/yr) run 13 % and 6 % wetter than IMD (596 mm/yr). Annual correlation with the IMD Sindhanur cell is 0.58 and 0.57.
- ⚠️ **SoilGrids:** 3 rural points; modelled, very wide uncertainty; organic carbon probably overestimated. Weak prior only; Soil Health Card values win.
- ⛔ **MODIS** host unreachable from this network. ⛔ Crop-yield portals blocked or unreachable: owner action.
- **IMD certificate error:** resolved without disabling verification. It was server-side and intermittent (1 of 2 IMD servers refuses connections; the other serves a valid GlobalSign chain). No proxy or custom certificate authority on this machine. The full re-download needed 0 retries.
- **SPI:** the data is long enough (WMO 30-year baseline). **Not validated:** 2002–03 at the Sindhanur cell need station or KSNDMC verification. No validated SPI has been produced; nothing is shown in the app.
- No model trained, no app code changed, no package installed.

## Step 3: ML feasibility ✅ (2026-12-14)

Report: **`docs/ML_FEASIBILITY_REPORT.md`**. No model trained; no data or app code changed.

- **Drought:** statistical index (SPI-3/6, % of normal, dry spells), **not ML**. Ready once the rainfall series is validated.
- **Crop suitability:** **rule-based** score (FAO ECOCROP / UAS Raichur requirements plus the farmer's Soil Health Card values). No labels exist, so no ML.
- **Yield:** Raichur **district** statistics cannot support Sindhanur-specific predictions:
  - Sindhanur is largely canal-irrigated, unlike much of the district.
  - Boundaries changed (Koppal split in 1997; taluk reorganisation around 2017–18).
  - Only about 25–50 rows per crop.
  - Plan: trend baseline → ridge regression on 2–4 features, rolling-origin validation. Ship only if it beats the baseline, labelled "Raichur district estimate". RF/XGBoost is not justified.
- **Vegetation:** NDVI anomaly (indicator only) after an NDVI source and field boundaries exist.
- **Gaps:**
  - Owner: crop statistics, station/KSNDMC rainfall, NDVI account.
  - Agent, on approval: Raichur boundary polygon, IMD temperature grid, declared drought years, taluk crop area.

## Step 3 follow-up: drought records, temperature, SPI, suitability (2026-12-14)

Details: `DATASET_INSPECTION.md` §2.5–2.7 and §5; `ML_FEASIBILITY_REPORT.md` §3.2–3.3.

- **Rainfall series:** the IMD Sindhanur cell (original) is primary, with 2002–03 **flagged** (data-driven rule; nothing replaced). The IMD 3×3 average is a mandatory sensitivity companion. ERA5 and NASA POWER are rejected for SPI (correlation 0.63–0.67 with IMD).
- **`analysis/spi.py`:**
  - Series option, quality gates G1–G4, a `quality_flags` column, and a sensitivity run without the flagged years.
  - SPI-3/6 pass all months; SPI-1 April–November only.
  - **PROVISIONAL**, meteorological drought only.
- **Declared drought:**
  - Official orders could not be retrieved; KSNDMC's 2017 drought-vulnerability report has no year list, so it was deleted.
  - 3 news-reported years are stored as **unverified**, not used for validation.
  - A rainfall-only SPI does not reproduce the reported 2023 declaration.
- **IMD temperature (1°):**
  - 1991–2025, maximum and minimum, complete, lossless, checksummed, stored separately.
  - Agrees with ERA5 and NASA POWER (r 0.90–0.95); no jump at the 2008 station change.
  - Not used in SPI; reserved for heat stress and SPEI.
- **Suitability:** `analysis/suitability.py` is a rule engine labelled "Rule-based guidance (not an ML prediction)". It rejects any requirement without a source. The table is **empty** because the FAO ECOCROP tool is not working and the GitHub copy is unlicensed.
- **Tests:** `analysis/tests/test_analysis.py` **15/15 pass**.
- **Unchanged:** no app code changed, no model trained, nothing committed.

## UAS Raichur crop guidance (2026-12-14)

- **Package of Practices:** the UAS Raichur Package of Practices is **not online**; the university site, KrishiKosh and web search were checked. Owner action: obtain a copy.
- **Used instead:** the official ICAR-CRIDA *Agriculture Contingency Plan for District Raichur* (2011, prepared with MARS, UAS Raichur), checksummed and stored locally only. Only short cited facts are used, respecting copyright.
- **Reference table:** `analysis/crop_reference_raichur.csv` has 36 rows.
  - Crops covered: paddy, cotton, groundnut, red gram, bengal gram; maize is not covered by the source.
  - Content: sowing windows, soils, canal contingencies.
  - Every row is labelled **Raichur district** and **not validated for Sindhanur**. Missing items are recorded as "not stated"; one misprint is flagged and unused.
- **Code:** `suitability.load_reference()` and `sowing_options()` added. Tests: **18/18 pass**.
- **Rainfall sanity check:** district normal rainfall in the plan is 621 mm vs. 596 mm at the IMD Sindhanur cell.
- No app code changed; nothing committed.

## Step 4: Provisional SPI drought index (2026-12-14) — PROVISIONAL / EXPERIMENTAL

Details: `DATASET_INSPECTION.md` §7.
- **New pipeline:** `analysis/run_spi_pipeline.py` (reproducible; records the input SHA-256; aborts if the input changes).
  - Daily IMD Sindhanur-cell rainfall → complete monthly totals → SPI-1/3/6 (gamma + zero mixture, 1991–2020 baseline, gates G1–G4) → McKee categories.
  - The 3×3 companion is computed alongside; months where the two disagree are marked "UNCERTAIN".
- **Flags:** 2002–03 are flagged on every affected value and kept unchanged.
- **Outputs:** `data/derived/spi_sindhanur_PROVISIONAL.csv` and `_meta.json`; every row has status **PROVISIONAL/EXPERIMENTAL**.
- **Results:**
  - SPI-3/6 cover all months; SPI-1 April–November only.
  - 24–31 % of category calls differ from the 3×3 companion.
  - All 4 kharif seasons with October SPI-6 ≤ −1 (1997, 2002⚑, 2003⚑, 2011) are UNCERTAIN.
  - 2023, reported as declared drought, is near normal.
- **Tests:** `analysis/tests/test_analysis.py` **27/27 pass**, including 9 new synthetic tests (standardisation, planted drought, scale invariance, monotonicity, zero mixture, dry-season gate, missing day, McKee boundaries, end-to-end pipeline with planted anomaly).
- **Unchanged:** not an ML model, not in any farmer-facing alert, no app code changed, nothing committed.

## Step 5: Provisional SPI on the dashboard (2026-12-14) — PROVISIONAL / EXPERIMENTAL

**Endpoint:** `GET /api/drought/spi`
- Needs a logged-in farmer: 401 without a token; the auth code is unchanged.
- Takes no parameters. Location is fixed to Sindhanur Taluk, Raichur.
- Returns camelCase JSON with:
  - status `PROVISIONAL / EXPERIMENTAL — NOT VALIDATED FOR FARMER WARNINGS`, `validated: false`, `forFarmerWarnings: false`
  - the method ("statistical index — not a machine-learning prediction and not a forecast")
  - location, dataset (IMD 0.25° gridded rainfall, Pai et al. 2014; Sindhanur cell 15.75° N 76.75° E; 3×3 comparison; baseline 1991–2020)
  - coverage (1991-01 to 2025-12, last observation 2025-12-31)
  - flagged years 2002 and 2003 with their reasons, plain-language warnings, and 420 monthly rows (SPI-1/3/6, category, comparison value, agreement, suspect flag)
- `Cache-Control: private, max-age=3600`.
- If the files are missing or fail validation it returns **503** with a generic message and `Retry-After`. No file paths are sent and no raw files are served.

**Computation stays separate from the API:**
- `analysis/run_spi_pipeline.py` computes the SPI offline.
- `backend/drought.py` only reads, validates and serves the precomputed `data/derived/` files.
  - Checks: columns; PROVISIONAL status in the metadata and on each row; known categories; |SPI| ≤ 5; plausible rainfall; no duplicate months; month order.
  - It caches until a file changes, and never serves a broken update from the old cache.
- The pipeline now also records `first_month`, `last_month` and `last_observation_date`.
- No values are changed, filled in or smoothed.

**Dashboard:**
- New sidebar page **"Drought Index (SPI)"** (`#/drought`), next to Hazard Alerts. Nothing changes on Home, the notification bell or Hazard Alerts.
- A prominent banner shows the PROVISIONAL / EXPERIMENTAL label plus "statistical index, not ML, not a forecast, do not use for farm decisions or warnings". A new orange `PROVISIONAL / EXPERIMENTAL` data badge appears on the panels.
- **SPI history chart:**
  - SPI-1/3/6 tabs, a From/To year range, and "All years" / "Last 10 years" buttons.
  - An optional thin line for the 3×3 comparison series.
  - Dashed lines at −1, −1.5 and −2; flagged years 2002–03 hatched and labelled.
  - Missing months are left as gaps, with a count of them.
  - A month readout (hover, or the arrow keys) shows SPI, category, comparison value, an "Uncertain: series disagree" tag, a flagged-year tag and rainfall.
  - The same data is available as a table.
  - Bar colours passed a colour-blindness check in light and dark mode.
- **Dry periods list:** runs of SPI ≤ −1 in the selected range, with uncertain and flagged tags, and the note "not official drought declarations".
- **Data and coverage panel:** dataset, source, series, comparison, normal period, coverage and last observation date.
- **Data quality warnings panel:** flagged years and every warning from the API.
- Loading state; an error state with Retry; a 401 ends the session as elsewhere in the app. Responses not marked provisional/unvalidated are refused by the frontend.
- Hindi and Kannada text was added. It is marked `[new]` and needs review by a native speaker.

**Files:**
- New: `backend/drought.py`, `backend/tests/test_drought_api.py`, `frontend/src/lib/droughtIndex.js`, `frontend/src/pages/DroughtPage.jsx`.
- Edited: `backend/main.py` (endpoint only), `analysis/run_spi_pipeline.py`, `analysis/tests/test_analysis.py`, `frontend/src/Dashboard.jsx`, `config/navigation.js`, `components/ui/DataBadge.jsx`, `i18n/translations.js`, `styles/dashboard-react.css`.

**Tests (2026-12-14):**
- `backend/tests/test_drought_api.py`: **15/15**. Covers 401, response shape, labels, flags, values unchanged, location fixed, 503 cases (missing files, bad columns, not provisional, bad SPI, non-numeric values, unlabelled row, duplicate month, corrupt meta), cache reload, and the real derived file.
- Existing suites still pass: weather **27/27**, auth/backend **44/44**, analysis **27/27**.
- Frontend:
  - oxlint clean; `vite build` OK.
  - Logic checks **23/23** (real API JSON plus synthetic edge cases).
  - Headless Edge run against a throwaway API (rolled-back DB, port 8001) and a test build (port 5174): page loads, chart, hover, range, SPI-6, table, dark mode, Kannada, error → Retry, 390 px mobile, Home unchanged; no console errors.
- After testing: test servers stopped; database still has 2 farmers; reference HTML files unchanged.

**Limitations:**
- Not validated against official drought declarations or rain gauges.
- 24–31 % of months disagree with the 3×3 comparison.
- 2002–03 are suspect.
- Rainfall only (no canal water, soil moisture or temperature).
- SPI-1 is missing in dry-season months.
- Data ends Dec 2025. The derived files are git-ignored, so another machine must run the pipeline first, or the page shows "not available".
- Translations of API warning text are English only.

## Yield model (2026-12-14) — NOT TRAINED, insufficient data

Details: `YIELD_MODEL_REPORT.md`.
- **Audit:** 0 Raichur yield records.
  - data.gov.in DES download needs a login or API key (GODL-India licence). _(Corrected 2026-12-15: probably no login; see below.)_
  - ICRISAT DLD and the APY portal time out.
  - The 2011 contingency plan has a single 2005–08 average per crop.
- **New:** `analysis/train_yield_model.py`. Audit → quality gate (≥ 20 usable years, verified units, flagged years excluded) → rolling-origin trend / mean baselines, Ridge, RF and XGBoost → MAE, RMSE, R². Saves pipeline + trend + metadata only if it beats the trend baseline.
  - Real run: exit 3, "INSUFFICIENT DATA"; nothing trained or saved.
- **Tests:** `analysis/tests/test_yield_model.py` 11/11, synthetic values in temporary folders only (includes a no-lookahead test). Analysis tests 27/27.
- **Scope:** any model will be a **Raichur district estimate**, never Sindhanur or field-level. Nothing installed, no app/frontend change, nothing committed.

## Yield pipeline prepared (2026-12-14) — still NOT TRAINED

Details: `YIELD_MODEL_REPORT.md` §5 and §8; team instructions: `YIELD_DATA_GUIDE.md`.

**Reused:**
- `spi.py`: rainfall loader and 2002–03 flags.
- IMD temperature extracts.
- SoilGrids points.

**New modules:**
- `analysis/yield_data.py`: reading and checks (missing values, duplicates, units, outliers, geographical coverage, taluk separation).
- `analysis/yield_features.py`: weather, irrigation, area and soil features; only available ones are used; fixed priority.
- `analysis/validate_yield_data.py`: read-only inspector, hash before/after.
- `analysis/train_yield_model.py`, rewritten: chronological test set + rolling validation; RF / XGBoost / Ridge vs trend / mean / persistence baselines; MAE, RMSE, R²; saves pipeline + metadata; refuses synthetic input.

**Fixtures:** `analysis/tests/fixtures/yield/` (synthetic, labelled).

**Folder:** created `data/raw/crop-yield/` (git-ignored) with a pointer README.

**Real runs:**
- Validator exit 1 (no CSV).
- Trainer exit 3 (insufficient data).
- No model exists.

**Tests:**
- Yield 22/22 (system Python); 22 with 6 skipped in backend venv.
- Analysis 27/27.

**Remaining dependencies:**
- Real Raichur crop statistics (owner/team).
- Cotton units confirmation.
- Canal-release data for paddy.
- A district-wide IMD rainfall extract (current rainfall features cover only the Sindhanur part of Raichur).

**Start training when data arrives:** see `YIELD_DATA_GUIDE.md` §3–4.

## Team dataset bundle imported (2026-12-15) — still NOT TRAINED

- **`.gitignore`:** now also ignores the root `/data/` folder and archives (`*.zip`, `*.7z`, `*.rar`, `*.tar`, `*.tar.gz`, `*.tgz`). No tracked file is affected.
- **Copied** 11 CSVs and 1 README, byte-identical, into `data/raw/crop-yield/` and `data/raw/team-bundle/`. The team's originals are unchanged.
- **Downloaded ZIP** `Apex_OrbitalX_ML_Data_Preparation.zip` is empty (22 bytes) and was refused. The prepared files came from the team's `data/data/` folder.
- **New:** `analysis/import_bundle.py` (safe import), `analysis/bundle_data.py` (readers and checks), `analysis/tests/test_dataset_bundle.py`.
- **Changed:** `analysis/yield_data.py` reads the prepared crop layout, obeys its units and refuses non-consecutive year ranges.
- **Validation:** 11/11 files recognised, no errors. Points to remember:
  - Monthly NDVI and EVI: 4 months missing, and 17 months with under 10 % of the usual pixels. Nearly all of these are in June to October, so the Kharif signal is the weakest.
  - SOI canals: 3 rows with length 0.0 km and 8 repeated IDs, all in the source. Never add the SOI and Bharat Maps lengths.
- **Crop data:** 9 years at most, so no series is ready.
- **1997 record:** confirmed on the official DES portal (26 years), not imported. See `YIELD_MODEL_REPORT.md` §2.1.
- **Tests:** bundle 24/24, yield 22/22, analysis 27/27.
- No model trained, no app, frontend or authentication change, nothing installed or committed.

## Data readiness audit (2026-12-15)

- Full inventory, quality findings and ML suitability: `DATA_READINESS_REPORT.md`.
- Result: no series is ready; there is no Sindhanur yield label. Nothing was trained.

## Historical-average yield baseline (2026-12-15)

- `analysis/yield_baseline.py`: mean, median, min, max, SD and number of years per crop and season, plus production for a given land area. Plain arithmetic, **not ML**. Details: `YIELD_BASELINE.md`.
- Labelled "Raichur district historical proxy — not Sindhanur-specific". Cotton stays in bales; series with under 3 years give no estimate.
- **Connected to the app (approved):** `GET /api/yield/baseline` (login required) and a Home panel. Crops: Rice (Paddy), Wheat, Sugarcane; only series with at least 3 years are shown. No database or login change.
- **Wheat Rabi added (2026-12-15)** from the team's `Wheat.xls` (8 years, 25–416 ha, mean 0.84 t/ha), with a small-crop warning. Rice results are unchanged; Sugarcane is still unavailable. New reader: `analysis/des_report.py`.
- **Permission to reuse the government figures publicly has not been obtained** (`YIELD_BASELINE.md` §8).
- **Panel improved (2026-12-15):** the "Indicative Production Estimate" is separate from the recorded past yields; converted land area and all years are shown; stricter area input. Calculation method unchanged.
- Hindi and Kannada wording needs a native-speaker review.

## Exact next steps

1. **Owner:**
   - Request the drought Government Orders (order number and date per year) and/or KSNDMC rain-gauge data.
   - Get the 1997-98 to 2022-23 Raichur crop statistics: email DES for permission, or download the data.gov.in file from another network.
   - Obtain the UAS Raichur Package of Practices (base fertiliser doses, durations, varieties, numeric soil requirements).
2. After validation material arrives: validate the provisional SPI (hit rate, false alarms, 2002–03) and decide how to present UNCERTAIN months. Until then the dashboard page stays PROVISIONAL / EXPERIMENTAL and feeds no alerts.
3. Fill the suitability table from verified sources only, then connect it to the Soil Health Card inputs.
4. Owner: review the Drought Index page and the Hindi/Kannada wording.
5. Do not commit before the owner approves.
