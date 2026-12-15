# Apex OrbitalX: Dataset inspection (Phase 3, Step 2)

_Updated 2026-12-14. Scope: Sindhanur Taluk (15.77 °N, 76.76 °E), Raichur district, Karnataka. Raw data is in `data/raw/` and derived files are in `data/derived/`. Both are git-ignored and nothing has been committed. Raw observations are never edited, filled or resampled. No model has been trained. Scripts are in `analysis/` (standard-library Python)._

Legend:
- ✅ inspected
- ⚠️ usable with caveats
- ⛔ not obtained

## 1. Summary

| Use-case | Data in hand | Verdict |
|---|---|---|
| **Drought (SPI)** | ✅ IMD gridded rainfall, 1991–2025: 35 complete years, 420/420 months, 0 missing. ✅ ERA5 and NASA POWER for comparison. ⛔ Official declared-drought orders not obtained (§2.6). | **Series selected (§5):** the IMD Sindhanur cell is primary, with 2002–03 flagged, and the IMD 3×3 average is a mandatory sensitivity companion. Quality-gated SPI-1/3/6 have been computed but are **PROVISIONAL**, because there are no official records to validate them against. |
| **Crop suitability** | ⚠️ SoilGrids at 3 rural points (modelled, very wide uncertainty); ✅ climate; ✅ **Raichur district crop guidance** (ICAR-CRIDA / UAS Raichur contingency plan, §2.8); ⛔ numeric crop requirements such as pH or rainfall (ECOCROP not working, §2.7) | A rule-based **sowing-window and water-regime** lookup is possible at **district level** (cited, 36 rows). Numeric soil and climate thresholds are still unavailable. Nothing is validated for Sindhanur. |
| **Heat stress / future SPEI** | ✅ IMD 1° maximum/minimum temperature, 1991–2025 (§2.5) | Temperature is kept separate from SPI. The sources agree well (daily correlation 0.90–0.95). |
| **Yield prediction** | 🟡 2026-12-15: team file with 9 years (2014-15 to 2022-23). A 26-year official record exists but is not imported. | **Blocked** until at least 20 usable years are in `data/raw/crop-yield/`. District-level only, about 20–50 rows per crop. |
| **Crop health** | ⛔ MODIS unreachable from this network | Needs an Earthdata or Copernicus account (owner) and field boundaries (Phase 4). NDVI/EVI are **vegetation indicators, not disease diagnoses**. |

## 2. Inspected datasets

### 2.1 IMD 0.25° gridded daily rainfall ✅ (primary rainfall source)
- **Source:** India Meteorological Department, Pune. https://www.imdpune.gov.in/cmpg/Griddata/Rainfall_25_Bin.html (POST to `rainfall.php`, one whole-India file per year).
- **Licence / access:**
  - Free download with no registration.
  - **Citation required:** Pai D.S. et al. (2014), *Mausam* 65(1), 1–18.
  - No explicit redistribution licence was found, so the data is kept local only.
- **Nature:** gauge-based, interpolated onto a 0.25° grid (about 27 km × 27 km cells). It is **not** a single station. Values are stored as float32 mm/day; −999 means no data.
- **Download (verified 2026-12-14):**
  - **35/35 years, 1991–2025.**
  - Every file has the exact expected size (135 × 129 cells × 365/366 days × 4 bytes); 890.5 MB downloaded in total.
  - Layout check passed: an Arabian Sea cell reads −999.
  - SHA-256 of every year is recorded in `MANIFEST_IMD.json`. **All 35 checksums are identical across two independent downloads.**
  - The full-India file is kept for 2024 only, as the reference original (25.5 MB), to limit OneDrive sync. For the other years the checksum, URL, size and an exact copy of the Sindhanur cells are kept; the originals can be re-downloaded and verified against the checksums.
- **Extract:** `sindhanur_3x3_daily_rainfall_mm.csv` holds the 9 cells (lat 15.5/15.75/16.0 × lon 76.5/76.75/77.0), 12,784 days.
  - It is **lossless**: every value round-trips to the identical float32, checked by the script.
  - Earlier issue: a first extraction used 6 significant digits, which changed 722 of 3,294 values in 2024 by up to 0.0003 mm. It was discarded and regenerated.
- **Quality:** 0 missing or undefined values; 420/420 complete months; maximum daily value 217 mm.
- **Sindhanur cell (15.75 °N, 76.75 °E) vs. its 8 neighbours** (`grid_compare.py`):

| | Sindhanur cell | 8 neighbours |
|---|---|---|
| Mean annual rain | 596 mm | 533–631 mm |
| Wet days/yr (≥ 2.5 mm) | 43.1 | 34–49 |
| Daily correlation with Sindhanur cell | — | 0.56–0.79 |
| Ratio to neighbours' median (annual) | median 1.06; middle half of years 0.93–1.12 | |

- **Possible grid artefacts:**
  - In 2002 and 2003 the Sindhanur cell got **135 mm and 155 mm**, only 0.37× and 0.45× its neighbours' median (369 and 345 mm). These are the only years it falls below 0.5×.
  - It is unusually high in 1993, 2007 and 2009 (1.4–1.5×).
  - The cell at 16.0 °N, 77.0 °E shows similar dips (1998–99), so such jumps occur across this grid. They are probably linked to changes in which rain gauges fed the interpolation, but that is **not verified**.
  - ERA5 (529 mm) and NASA POWER (527 mm) do not show 2002 as extreme, although 2003 is also dry in ERA5 (321 mm).
  - **Conclusion:** the cell is not systematically biased, but **2002–03 are suspect and unresolved.** They are kept unchanged and flagged.
- **3×3 average** (`data/derived/sindhanur_3x3_comparison_daily.csv`): a separate comparison file holding the original Sindhanur value verbatim, plus the 3×3 mean, minimum, maximum and the difference.
  - Mean annual rain: 577 mm.
  - It correlates better with ERA5 (0.79 vs 0.58) and NASA POWER (0.64 vs 0.57). **This is not evidence that it is more accurate:** averaging smooths the series the same way ERA5's coarse grid does. The 3×3 block (about 80 km) is also larger than the taluk.
  - Validating either series needs station data (§6).

### 2.2 Open-Meteo Historical Weather (ERA5 / ERA5-Land reanalysis) ✅
- **Source:** https://open-meteo.com/en/docs/historical-weather-api
- **Licence:** CC BY 4.0. The free API is **non-commercial** only (https://open-meteo.com/en/terms). No registration.
- **Coverage:** grid point 15.78 °N, 76.75 °E (390 m elevation); 1991–2025; 12,784 days; 0 missing values.
- **Variables:** rainfall, maximum and minimum temperature, FAO ET₀.
- **Comparison:**
  - Mean annual rain 676 mm, **13 % above IMD's** Sindhanur cell.
  - Correlation of annual totals with IMD: 0.58 (Sindhanur cell) / 0.79 (3×3 mean).
  - 2024: ERA5 923 mm vs IMD 551 mm.
- **Status:** model output. Useful for temperature and ET₀; **for rainfall, IMD (gauge-based) is preferred.**

### 2.3 NASA POWER (Agroclimatology) ✅
- **Source:** https://power.larc.nasa.gov/docs/services/api/
- **Licence:** NASA open data, citation requested. No registration.
- **Coverage:** 15.77 °N, 76.76 °E; 1991–2025; 12,784 days; 0 missing values.
- **Variables:** corrected precipitation (PRECTOTCORR), maximum and minimum temperature, relative humidity.
- **Comparison:** mean annual rain 629 mm; correlation with IMD 0.57 (Sindhanur cell) / 0.64 (3×3 mean); correlation with ERA5 0.62. This is a coarse grid (about 0.5°).

### 2.4 ISRIC SoilGrids 2.0 ⚠️
- **Source:** https://rest.isric.org (beta API; fair use 5 calls/min).
- **Licence:** CC BY 4.0.
- **Resolution:** 250 m. **Modelled (digital soil mapping), not field-tested.**
- **Samples:**
  - The town point returned all `null`, because built-up areas are left out.
  - 3 rural points, (15.72, 76.70), (15.82, 76.82) and (15.70, 76.82), all succeeded; one needed a retry.
  - Depths 0–60 cm. Units are converted with the `d_factor` stated in each file; raw files are unchanged.

| 0–5 cm (mean of 3 points) | Value | 90 % interval (typical) |
|---|---|---|
| pH (H₂O) | 7.0–7.1 | 5.0–8.9 |
| Clay / sand / silt | 35–37 % / 42–43 % / 21–22 % | clay 2–89 % |
| Soil organic carbon (SOC) | 14.7–21.9 g/kg (1.5–2.2 %) | 3–42 g/kg |
| Nitrogen | 1.6–1.9 g/kg | 0.2–6.2 |
| CEC / bulk density / coarse fragments | about 21 cmol/kg / 1.5 kg/dm³ / about 14 % | very wide |

- **Assessment:**
  - The three points are almost identical, and the uncertainty ranges cover almost every possible soil.
  - The organic-carbon values are well above the Soil Health Card "medium" band (0.5–0.75 %), which suggests overestimation here.
  - **Use only as a weak regional prior.** Field-tested Soil Health Card values must always override it and must be labelled differently in the app.

### 2.5 IMD 1° gridded daily maximum/minimum temperature ✅ (kept separate from rainfall)
- **Source:** IMD Pune, https://www.imdpune.gov.in/cmpg/Griddata/Max_1_Bin.html and `Min_1_Bin.html` (POST to `maxtemp.php` / `mintemp.php`).
- **Licence / access:**
  - Free, no registration. **Cite Srivastava et al. (2009)**, *Atmos. Sci. Lett.* 10, 249–254.
  - A Stanford catalogue copy of this dataset says it "may not be reproduced or used … without permission". Treated as **local research use only; no redistribution.**
- **Format:** float32, 31×31 grid (67.5–97.5 °E, 7.5–37.5 °N), °C, no-data value 99.9.
- **IMD note:** data from 2008 onward uses fewer stations (about 180). The IMD page text says "1951–2024", but 2025 downloaded at full size; **treat 2025 as provisional.**
- **Download:**
  - 35/35 years for both maximum and minimum (2 × 49.1 MB), exact sizes, layout checks passed (sea point 99.9, land plausible), 0 retries.
  - SHA-256 per year in `imd-gridded-temperature/MANIFEST_IMD_TEMP.json`.
  - Lossless 3×3 extract around the 1° cell containing Sindhanur (15.5 °N, 76.5 °E, covering 15–16 °N, 76–77 °E). Full-India files are kept for 2024.
- **Quality:**
  - 0 missing; 12,784 days.
  - Maximum 23.3–42.4 °C (mean 33.0); minimum 9.3–27.8 °C (mean 20.8).
  - **No jump at the 2008 station change:** maximum 32.95 → 32.98 °C, minimum 20.76 → 20.78 °C.
- **Agreement:** temperature agrees far better across sources than rainfall does.
  - ERA5 maximum: r = 0.94, bias +0.1 °C. ERA5 minimum: r = 0.95, bias +1.6 °C.
  - NASA POWER maximum: r = 0.90, bias +1.1 °C. NASA POWER minimum: r = 0.94, bias +0.3 °C.
- **Heat:** about 9.7 days/yr with a maximum of at least 40 °C (no trend across 2008); the most was 32 days in 2016.
- **Use:**
  - **Not used in SPI.** Candidate for heat-stress indicators and a future SPEI, where evaporation would be estimated from temperature with the Hargreaves formula, or ERA5 ET₀ used, to be decided then.
  - Caveat: a 1° cell is about 110 km across, so these values are not specific to Sindhanur.

### 2.6 Declared-drought records ⛔ (official orders not obtained)
- **Official source:** Karnataka Revenue Department (Disaster Management) Government Orders, based on KSNDMC assessments under the Government of India drought-management manual (KSNDMC hosts the revised 2016 version).
- **Attempts:**
  - KSNDMC's "Orders" page loads with JavaScript; no documents were retrievable.
  - The Revenue Department's order list (74 PDFs) contains no drought orders.
  - KSNDMC's *Drought Vulnerability Index report 2017* was downloaded, inspected and **deleted**: it rates vulnerability (Sindhanur appears in the vulnerable-taluk lists) and does **not** list declaration years.
- **Kept:** `drought-declarations/sindhanur_declarations_SECONDARY_unverified.csv`, news reports only:
  - 2023: severe (reports differ between the September and November orders).
  - 2026: severe; outside our data.
  - 2012: year inferred, article unconfirmed.
- **Geographic level:** taluk. **Limitations:**
  - These are secondary sources, not orders.
  - Declarations follow several triggers: rainfall deviation, dry spells, vegetation, sowing, ground truth.
  - For a canal-irrigated taluk they may reflect reservoir or canal shortages.
  - Rainfall indices would partly agree by construction, so validation is circular.
- **Not used as validation labels** until matched to an order number and date. Owner or KSNDMC request needed.
- **Consistency check (context only):**
  - No rainfall series shows 2023 as a strong meteorological drought: Sindhanur cell SPI-3 (Sep) +0.21, SPI-6 (Oct) −0.55.
  - 2023's longest monsoon dry spell was 17 days (rank 22/35).
  - **So a rainfall-only SPI cannot reproduce the reported 2023 declaration.**

### 2.7 FAO ECOCROP (crop requirements) ⛔
- **Source:** FAO; the official catalogue entry (https://data.apps.fao.org/catalog/dataset/ecocrop) gives the licence as **CC BY 4.0**.
- **Status:** the database was discontinued around 2015. The FAO ECOCROP tool returns **0 results for every search, and every crop page errors.**
- **Third-party copy:** the OpenCLIM GitHub copy has **no licence**, so it is not used.
- **Consequence:** no verified crop-requirement values. The suitability table stays empty, and no values have been invented.

### 2.8 Raichur district crop guidance (ICAR-CRIDA / UAS Raichur) ✅ (district level)
- **Searched first for the UAS Raichur Package of Practices.** It was not found online: not on the university site (uasraichur.karnataka.gov.in, whose menu loads with JavaScript; only notices are listed), not in KrishiKosh, and not via web search.
  - **Owner action:** obtain the current UAS Raichur crop-cultivation guide (printed or from the Directorate of Extension) for base fertiliser doses, durations and varieties.
- **Used instead (official, prepared with UAS Raichur):** *"State: KARNATAKA Agriculture Contingency Plan for District: RAICHUR"*.
  - Published by ICAR-CRIDA's district plan series; prepared with the Main Agricultural Research Station, UAS Raichur.
  - File dated 3.2.2011; area statistics from 2008–09.
  - URL: https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20(Pdf)/UAS,%20Raichur/KA10-Raichur%203.2.2011.pdf
  - SHA-256 `e92e9920…bd93`; stored in `data/raw/crop-guidance/` (local only).
- **Copyright:** ICAR / UAS Raichur. UAS Raichur's site policy requires prior permission to republish and acknowledgement of the source. **Only short factual extracts with page citations are used; the document is not reproduced.**
- **Extraction:** a standard-library PDF text extractor that decodes the fonts' character maps. Table cells were assigned to crop columns **using text coordinates**, not reading order, because the flattened text was ambiguous.
- **District facts (pp. 1–4):**
  - North Eastern Dry Zone (KA-2/KA-3).
  - **Normal annual rainfall 621 mm** (June–September 449 mm), close to IMD's Sindhanur cell mean of 596 mm, an independent sanity check.
  - Canals supply 72.2 % of the irrigated area.
  - Soils: deep black calcareous clayey 30.6 %, medium deep red gravelly clay 20 %, deep black clayey 16 %, …
- **Output:** `analysis/crop_reference_raichur.csv`, 36 rows. Each row has crop, season, water regime, attribute, the value **as printed**, parsed weeks (where unambiguous), page, `geographic_level = Raichur district` and `sindhanur_validated = no`.

| Crop | Normal sowing window (as printed, page) | Soil / farming situation | Irrigation / contingency | Duration / base fertiliser |
|---|---|---|---|---|
| Paddy | Kharif irrigated: 1st–4th wk June (p7); not listed as rainfed | Canal-irrigated area, "all types of soils" (p28) | Delayed canal water: short-duration varieties, 35–40-day seedlings, +20 % N; limited water: irrigate at hairline cracks (p28) | **Not stated** |
| Cotton | Kharif irrigated: 1st wk May – 3rd wk July (p8) | Medium to deep black soils (p13) | Skip-furrow irrigation; irrigate at critical stages (p28) | **Not stated** |
| Groundnut | Kharif irrigated: July (p8); rabi/summer irrigated: Dec end – mid-Jan (p8) | Medium deep black and red clay loam; shallow black and red soils (pp12–13) | 2 % urea spray after rains following a dry spell (p22) | **Not stated** |
| Red gram (pigeonpea) | Kharif rainfed: July; kharif irrigated: 1st wk June – 4th wk July (p8) | Medium deep black and red clay loam (p12) | 4-week delay: dry sowing on ridges 90 cm apart, +25 % seed, medium-duration varieties (Asha, Maruti) (p14) | **Not stated** |
| Bengal gram (chickpea) | Rabi rainfed: 1st wk Oct – 4th wk Nov (p7). ⚑ Rabi irrigated printed as "June": implausible, recorded but **not used** | Medium to deep black soils (p13) | Paddy–Bengal gram system under canals (p28) | **Not stated** |
| Maize | **Not covered**: not among the district's major crops in 2008–09 | — | — | — |

- **Limitations:**
  - The plan dates from 2011, uses 2008–09 crop statistics and is written for contingencies, not as a full package of practices.
  - It is **district-level**. Sindhanur is mainly canal command (Tungabhadra Left Bank Canal), so the canal-irrigated rows are the most relevant, but **none is validated for Sindhanur**.
  - Sowing dates may have shifted since 2011 (new varieties, Bt cotton, climate).
  - No pH, organic-carbon or rainfall thresholds, so the numeric requirements table stays empty.

## 3. Not obtained ⛔

| Dataset | Source | Status | Next action |
|---|---|---|---|
| MODIS MOD13Q1 NDVI/EVI (250 m, 16-day) | ORNL DAAC web service | **Host unreachable from this network** (DNS resolves; 2 connection attempts and 1 check failed). Stopped, as instructed. | Owner creates a NASA Earthdata account and orders a point sample with the AppEEARS tool, or a Copernicus account for Sentinel-2. |
| ICRISAT District Level Data | https://data.icrisat.org/dld/ | Connection refused | **Owner:** open the link, register if required, read the terms. |
| DES district-season crop statistics | data.gov.in (Government Open Data License – India) | HTTP 403 to automated access. _2026-12-15: 9 years received from the team; a 26-year record is confirmed on the DES portal (`YIELD_MODEL_REPORT.md` §2.1)._ | **Owner:** obtain the 1997-98 to 2022-23 rows. |
| UPAg / DES portals | upag.gov.in, aps.dac.gov.in | JavaScript-only / refused | Owner, manual |

## 4. IMD certificate error (resolved; verification never disabled)

- **Symptom:** while downloading 1997, one timeout was followed by two `CERTIFICATE_VERIFY_FAILED: unable to get local issuer certificate` errors. This is Python's equivalent of Node's `UNABLE_TO_VERIFY_LEAF_SIGNATURE`.
- **Checks on this machine:**
  - No proxy is configured (environment variables and WinHTTP).
  - No custom certificate authority: `SSL_CERT_FILE`, `REQUESTS_CA_BUNDLE` and `NODE_EXTRA_CA_CERTS` are unset.
  - Python 3.14.3 with OpenSSL 3.0.18 uses the Windows trusted store (50 certificate authorities).
- **Server:**
  - `www.imdpune.gov.in` resolves to 2 IP addresses.
  - **14.139.127.84** serves a complete chain: `*.imdpune.gov.in`, then GlobalSign GCC R46 OV TLS CA 2025, then GlobalSign Root R46. It verifies OK with OpenSSL (5 out of 5) and with Python's strict context, including the hostname check (3 out of 3, TLS 1.3).
  - **210.212.167.212** refuses connections.
  - The failure was therefore on the server side and intermittent, most likely an incomplete chain from one backend. It was **not caused by this machine, and there is no interception.**
- **Resolution:**
  - A normal retry with full verification succeeded.
  - The re-download of all 35 years needed **no retries**.
  - The script never disables verification; certificate errors are retried a limited number of times (3) and logged in the manifest.
- **Official alternatives, should the IMD site become unusable:**
  - IMD 1° gridded rainfall: same site, too coarse.
  - KSNDMC taluk/hobli rain-gauge data (Karnataka): the best source for validating the grid, but bulk access is unclear and needs the owner to request it.

## 5. Rainfall-series decision (2026-12-14)

Compared via `analysis/compare_series.py` (SPI from each series; quality gates applied):

| Measure | IMD Sindhanur cell | IMD 3×3 average | ERA5 | NASA POWER |
|---|---|---|---|---|
| Type | Rain-gauge based, original | Rain-gauge based, smoothed | Weather-model reanalysis | Model / satellite |
| SPI-3 correlation with Sindhanur cell | 1.00 | 0.90 | 0.67 | 0.63 |
| Same drought / no-drought call (SPI ≤ −1) as Sindhanur cell | — | 90 % | 84 % | 81 % |
| Max change in an SPI value if 2002–03 are excluded from the baseline | **0.72** | 0.24 | — | — |
| Kharif 2002 (SPI-3 Sep / SPI-6 Oct) | −2.79 / −2.41 ⚑ | −1.91 / −1.25 | −1.11 / −0.41 | −1.18 / −0.22 |

**Decision:**
1. **Primary: the IMD Sindhanur cell (15.75 °N, 76.75 °E).**
   - It is the only gauge-based series that actually covers Sindhanur.
   - Its values are original and unchanged.
   - 2002–03 are **flagged** (data-driven rule: annual total < 0.5× or > 2× the neighbours' median). The flag carries into every SPI value whose window touches those years. Nothing is removed or replaced.
2. **Mandatory companion: the IMD 3×3 average** (sensitivity check).
   - If the two give different drought categories, the result must be shown as **uncertain**.
   - It is **not** treated as more accurate: it agrees better with ERA5 because averaging smooths the series, and it covers about 80 km, more than the taluk.
3. **ERA5 and NASA POWER are not used for SPI.** They are model-based, correlate only 0.63–0.67 with IMD, and run 6–13 % wetter.
4. **Status: PROVISIONAL.**
   - There are no official declaration records, and the 2023 check shows that a rainfall-only index does not reproduce declarations.
   - SPI describes **meteorological** drought only.

**SPI quality gates (`analysis/spi.py`):**
- G1: at least 27 of 30 baseline years present.
- G2: no more than 1/3 of baseline totals are zero.
- G3: at least 20 non-zero values.
- G4: Kolmogorov–Smirnov fit check at the 5 % level.

Results for the Sindhanur cell:
- **SPI-3 and SPI-6 pass all 12 months.** SPI-1 passes only April–November.
- Baseline mean about 0.00 and spread 0.98–1.00.
- Outputs: `data/derived/spi_<series>.csv` (with a `quality_flags` column) and `spi_<series>_quality.json`.

## 6. Next steps

1. **SPI** (provisional, meteorological drought only):
   - Validation needs **official declaration orders** (order number and date, per year) and/or **KSNDMC rain-gauge or station rainfall**, especially for 2002–03.
   - Until then, show SPI-3/6 only as an ESTIMATE, using the Sindhanur cell plus the 3×3 average, with "uncertain" when they disagree.
   - SPI-1 only April–November.
2. **Owner actions:**
   - Crop statistics (ICRISAT and/or data.gov.in) into `data/raw/crop-yield/`.
   - Request the drought Government Orders or KSNDMC data.
   - Optionally, an Earthdata or Copernicus account for NDVI/EVI.
3. **Suitability:**
   - The district sowing-window and water-regime lookup is available (§2.8, cited, labelled "Raichur district guidance (not validated for Sindhanur)").
   - Numeric thresholds, base fertiliser doses and durations still need the UAS Raichur Package of Practices (owner) or another citable source, for example the University of Agricultural Sciences, Raichur crop-cultivation guides or another citable agronomy source, each value with a page reference.
   - Soil Health Card values take priority; SoilGrids is a labelled fallback only.
4. **Temperature:** heat-stress indicators and SPEI later, kept separate from SPI.
5. **Yield:** decide only after inspecting the owner's crop statistics. RF/XGBoost is not justified at district-level sample sizes.

## 7. Provisional SPI drought index (Phase 3 Step 4) — PROVISIONAL / EXPERIMENTAL

> **Not validated** against official drought records or independent rain-gauge observations. **Not an ML prediction.** **Not used in any farmer-facing alert.** No app code reads these files.

**Reproduce** (from `Apex-OrbitalX/`):
- `python -I analysis/run_spi_pipeline.py data/raw data/derived`
- Tests: `python analysis/tests/test_analysis.py -v` (**27/27 pass**)

**Input:**
- `data/raw/imd-gridded-rainfall/sindhanur_3x3_daily_rainfall_mm.csv`: lossless IMD 0.25° extract.
- Its SHA-256 is recorded in the output metadata, and the script aborts if the input changes during a run.
- **Original observations are only read.**

**Method:**
1. **Daily to monthly.** Daily rainfall becomes calendar-month totals. A month is used only if every day is present and ≥ 0. Missing or no-data days make the month (and every SPI window containing it) blank; nothing is filled in.
2. **Running totals:** 1-, 3- and 6-month totals ending in each month.
3. **Distribution fit:** for each calendar month, a gamma distribution is fitted (Thom's maximum-likelihood approximation) to the **1991–2020 baseline** (WMO standard normal).
   - **Zero rainfall** uses the mixed distribution H = q + (1 − q)·G(x), where q is the baseline share of zero totals (McKee et al. 1993; WMO-No. 1090). A zero month gets SPI = Φ⁻¹(q).
   - Probabilities are clipped to [10⁻⁶, 1 − 10⁻⁶], which limits SPI to about ±4.75.
4. **Quality gates** for each calendar month and timescale. If any gate fails, the value is blank and the reason is given in `quality_notes`:
   - G1: at least 27/30 baseline years.
   - G2: zero share at most 1/3.
   - G3: at least 20 non-zero values.
   - G4: Kolmogorov–Smirnov D ≤ 1.36/√n.
5. **Categories (McKee):** ≥ 2 extremely wet … > −1 near normal; (−1.5, −1] moderate; (−2, −1.5] severe; ≤ −2 extreme drought.
6. **Primary series and companion:**
   - Primary: the IMD Sindhanur cell (original values).
   - Companion: the IMD 3×3 average, computed the same way. Where the two categories differ, `agreement_k = UNCERTAIN (series disagree)`.
7. **Flags:** years where the Sindhanur cell is < 0.5× or > 2× its neighbours' median (currently **2002 and 2003**) mark every value whose window touches them ("window includes suspect year"). **Values are kept, not removed or corrected.**

**Outputs** (git-ignored):
- `data/derived/spi_sindhanur_PROVISIONAL.csv`: 420 months; every row has `status = PROVISIONAL/EXPERIMENTAL`.
- `spi_sindhanur_PROVISIONAL_meta.json`: status, input checksum, coverage, gates, flags, agreement counts.

**Coverage and results:**

| | SPI-1 | SPI-3 | SPI-6 |
|---|---|---|---|
| Months passing gates | Apr–Nov only (Dec–Mar fail G2: 40–67 % zero months) | all 12 | all 12 |
| Values | 280 | 418 | 415 |
| In drought (≤ −1) | 36 | 53 | 60 |
| Values whose category differs from the 3×3 companion | 66 (24 %) | 112 (27 %) | 129 (31 %) |
| Values flagged (2002–03 windows) | 16 | 26 | 29 |

- Kharif seasons with October SPI-6 ≤ −1: 1997 (−1.41), **2002 (−2.41 ⚑)**, **2003 (−2.29 ⚑)**, 2011 (−1.00). **All four are UNCERTAIN** (the companion disagrees).
- 2023, reported in the news as declared drought, is **near normal** (SPI-6 October −0.55).

**Synthetic-data tests (known expected behaviour):**
- The pipeline reproduces monthly totals from daily data.
- SPI has mean about 0 and spread about 1 on gamma-distributed rainfall.
- A planted near-zero July is the lowest July and ≤ −2.
- Multiplying all rainfall by a constant leaves SPI unchanged.
- SPI rises with rainfall within each calendar month.
- A month with 20 % dry years gives exactly Φ⁻¹(0.2) for its zero months.
- A month with 60 % dry years is blocked by G2.
- A missing day blanks that month's SPI-1 and the three SPI-3 windows containing it.
- End to end on a synthetic 3×3 grid: a planted anomaly year is flagged but kept, every row is labelled PROVISIONAL, and the input is byte-identical afterwards.

**Assumptions and limitations:**
- **Meteorological drought only** (rainfall). It ignores canal water, soil moisture and temperature; Sindhanur is largely canal-irrigated.
- Gamma fits on n = 30 per calendar month carry sampling uncertainty. G4 is lenient because the parameters are estimated.
- The zero handling (H = q) is one standard convention; alternatives such as q-centring (Stagge et al. 2015) shift zero-month SPI.
- The IMD grid is interpolated from rain gauges (cells about 27 km). The Sindhanur cell has suspect years, and a quarter to a third of category calls differ from the 3×3 companion.
- 2025 is included, but IMD data for recent years may be revised.
- Temperature is **not** used: SPEI and heat stress are separate future work (§2.5).

**Validation still required before any farmer-facing use:**
1. Official declared-drought Government Orders, by year and taluk.
2. Independent rain-gauge data (KSNDMC / IMD station) for the Sindhanur area, especially 2002–03.
3. Then hit-rate and false-alarm analysis, and a decision on how to show "UNCERTAIN" months.
