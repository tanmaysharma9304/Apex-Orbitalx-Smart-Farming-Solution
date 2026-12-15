# Apex OrbitalX: Data readiness report

_2026-12-15. Scope: the team's dataset bundle plus the data already in `data/raw/`. Every file was opened read-only. **No model was trained, and no value was filled in, changed or invented.**_

## 1. Answers first

| Question | Answer |
|---|---|
| Can the data support a reliable **Raichur district** yield model today? | **No.** The longest crop series has 9 years. The pipeline needs 20 usable years. |
| Could it soon? | **Probably, for a few crops.** An official 26-year record (1997-98 to 2022-23) exists. It needs permission before use (§7). At most 24 of those years are usable. |
| Can it support **Sindhanur Taluk** yield predictions? | **No.** There is no yield label for Sindhanur at all. More weather or satellite data cannot fix that. |
| What is usable now? | IMD weather, the Sindhanur NDVI/EVI series for showing vegetation condition (not yield), and groundwater history for context. |

**Main problems found:**
1. Rice Kharif is the only sizeable series with 9 years in tonnes. The maize, groundnut and ragi series cover very small areas. Cotton is large but reported in bales.
2. The satellite series seems to cover about 1,173 km², while the official taluk area is 1,616 km². The boundary used must be confirmed.
3. Clouds remove much of the June to September satellite signal. One monthly "taluk mean" rests on only 2 pixels.
4. The bundle's NASA POWER file repeats data we already had.
5. Soil classification is missing from the prepared folder.

**Update, same day:** the team added `Wheat.xls` (Raichur district, Wheat, Rabi, 8 years). It is valid and is used for the historical average only. See §3.7.

## 2. Inventory

### 2.1 Archives

| File | Size | Status |
|---|---|---|
| `Apex_app/data.zip` | 204,932 B | ✅ Valid: 17 files, integrity test passed. It holds the team's **originals**. |
| `Apex_OrbitalX_ML_Data_Preparation.zip` (Downloads) | 22 B | ⛔ **Empty.** It must be downloaded again. |

### 2.2 Prepared files (`Apex_app/data/data/`, no sub-folders)

| File | Bytes | Rows | Columns | Dates | Place |
|---|---|---|---|---|---|
| `raichur_crop_production_long.csv` | 6,180 | 70 | state, district, taluk (blank), crop, season, agricultural_year, area_hectares, production_value, production_unit, reported_yield, yield_unit | 2014-15 to 2022-23 | Raichur **district** |
| `Wheat.xls` (added later the same day) | 4,016 | 8 | State, District, Year, Area (Hectare), Production (Tonnes), Yield (Tonne/Hectare) | 2015-16 to 2022-23 | Raichur **district** |
| `power_daily_clean.csv` | 360,748 | 5,844 | YEAR, DOY, T2M, T2MDEW, T2M_MAX, T2M_MIN, RH2M, WS2M, GWETTOP, GWETROOT, GWETPROF, PRECTOTCORR | 2010-01-01 to 2025-12-31 | One point, 15.77 N 76.77 E |
| `Sindhanur_Monthly_NDVI_2015_2025(3).csv` | 5,700 | 132 | date, year, month, scenes, NDVI_mean, pixel_count | 2015-01 to 2025-12 | Sindhanur average |
| `Sindhanur_Monthly_EVI_2015_2025(3).csv` | 5,707 | 132 | date, year, month, scenes, EVI_mean, pixel_count | 2015-01 to 2025-12 | Sindhanur average |
| `Sindhanur_NDVI_yearly_2015_2025(3).csv` | 872 | 11 | year, NDVI_mean, NDVI_peak, n_images, source | 2015 to 2025 | Sindhanur average |
| `Sindhanur_Landsat_Yearly_EVI_2015_2025(2).csv` | 344 | 11 | Year, Mean_EVI, Image_Count | 2015 to 2025 | Sindhanur average |
| `Sindhanur_MODIS_EVI_Yearly_2015_2025(3).csv` | 561 | 11 | year, EVI_mean, EVI_peak, image_count | 2015 to 2025 | Sindhanur average |
| `pre_monsoon_groundwater.csv` | 15,873 | 136 | No., State, District, Taluk, Village / Station, Latitude, Longitude, Date, Year, Season, water level (mbgl), Data source | May 1994 to 2025, **none in 2020 and 2021** | 10 stations, Sindhanur |
| `post_monsoon_groundwater.csv` | 17,952 | 139 | same | November 1994 to 2023 | 10 stations, Sindhanur |
| `soi_canal_distribution.csv` | 16,110 | 140 | no., canal_name, additional_info, canal_type, distributary_name, length_(km), mid-point lat/lon, taluk_(subdivision), district, state, survey_date (all blank), soi_unique_id | Undated | Sindhanur |
| `bharat_maps_canal_distribution.csv` | 3,319 | 52 | no., canal_class, lining_type, name, state_code_in_source, length_(km), mid-point lat/lon, source_layer_id | Undated | Sindhanur area, by coordinates |
| `DATA_PREPARATION_README.md` | 1,154 | – | Notes by the team | – | – |

### 2.3 Duplicates and missing files

- **No byte-identical duplicates** among the 12 files.
- **Version suffixes** `(2)` and `(3)` come from repeated downloads. The values match the unsuffixed originals in `data.zip`.
- **Repeated content:** `power_daily_clean.csv` equals our existing `data/raw/nasa-power/sindhanur_daily_1991_2025.csv` on all 5,844 days for rainfall, Tmax, Tmin and humidity. Only the other six variables are new. Never use both as separate evidence.

| In `data.zip` but with no prepared version | Effect |
|---|---|
| `soil.csv`, `soil_csv.csv` (+ `.xml`): soil classification | **Expected but missing** from the prepared folder. Low value for a model (§3.4). |
| `POWER_Point_Monthly_…csv` | No loss: all 1,920 monthly values can be recomputed from the daily file (largest difference 0.005, rounding) |

### 2.4 Other raw data already in the project

IMD rainfall and temperature 1991–2025, NASA POWER and ERA5 1991–2025, SoilGrids (4 points), and the 2011 Raichur contingency plan. Details are in `DATASET_INSPECTION.md`. `data/raw/modis-ndvi/` is empty.

## 3. Data quality

General result: all 11 CSVs have a recognised header, no broken rows, no repeated keys, and no −999 markers. They match the originals in `data.zip` cell by cell.

### 3.1 Crop production and yield

- **Units:** hectares, tonnes and tonnes/ha. Cotton is in bales and bales/ha.
- **Consistency:** no missing area or production. All 56 tonnes entries agree with production ÷ area, after rounding.
- **Checked against the official portal:** 52 of 70 entries compared, all identical.

| Series | Years | Area range (ha) | Yield range | Verdict |
|---|---|---|---|---|
| **Rice Kharif** | 9 | 90,242–187,324 | 2,681–4,023 kg/ha | Good quality, too short |
| Cotton Kharif | 9 | 45,159–226,260 | 1.77–4.29 **bales**/ha | Too short; not in tonnes |
| Cotton Rabi | 5 | 250–4,897 | 0.59–1.20 bales/ha | Too short; not in tonnes |
| Maize Kharif | 9 | 135–4,077 | 1,267–7,597 kg/ha | ⚠️ Very small area, unstable yield |
| Maize Rabi | 9 | **11**–2,295 | 2,485–5,818 kg/ha | ⚠️ The highest yield comes from 11 ha |
| Groundnut Kharif | 9 | 343–5,457 | 552–1,351 kg/ha | ⚠️ Small area |
| Ragi, other pulses | 4–5 | 2–97 | – | ⛔ Too small to mean anything |
| Rice Rabi, groundnut Rabi | 1 | 66,511 and 18,041 | – | ⛔ Single year |

- **Why small areas matter:** a district yield from a few hundred hectares reflects a few farms or a few crop-cutting experiments. It is not a stable signal of weather.
- **No outliers** were flagged by the automatic check, but 9 points are too few for that to be strong evidence.
- **Crops left out of the prepared file:** the portal also has jowar, gram, tur, bajra and **Summer rice**, all covering far more land in Raichur than maize or ragi, and sunflower, which was large in the 2000s but is small now.
- **Possible season problem:** the portal lists Summer rice in every year but Rabi rice in only 3 of 26. Seasons must never be merged by name without checking.

### 3.2 Weather

| Check | Result |
|---|---|
| Missing days | 0 of 5,844 |
| Physical limits | Tmax 24.6–45.0 °C, Tmin 10.0–31.3 °C, rainfall 0–66 mm/day. No Tmin above Tmax |
| Monthly rainfall against IMD, 2010–2025 | r = 0.91; total 4 % lower than IMD |
| June–October rainfall against IMD | Single years can differ by over 20 % (2013: 479 mm against 635 mm) |
| Daily Tmax against IMD | r = 0.91; POWER is 0.65 °C warmer |
| GWETROOT, GWETPROF (soil wetness) | ⚠️ Sit at their floor of about 0.60 for more than half of all days (0.61 or lower). Little information |

POWER is **modelled** (MERRA-2, a cell of about 0.5° × 0.625°), not a station record. IMD rainfall stays the main source. IMD 2002 and 2003 rainfall is flagged as suspect.

### 3.3 NDVI and EVI

- **Values:** all in a valid range. NDVI and EVI agree with each other (r = 0.97).
- **Seasonal pattern:** peaks in October–November and a smaller one in March. This fits a Kharif and a Summer crop.

| Problem | Detail |
|---|---|
| **Area does not match** | Full coverage is 1,303,828 pixels. At 30 m that is about **1,173 km²**. The district irrigation plan gives Sindhanur as **1,616 km²**. Possible reasons: a boundary drawn after Maski taluk was separated, or a mask. _The cause is not known; ask the team._ |
| **Missing months** | 4: 2015-09, 2018-07, 2020-08, 2021-07 |
| **Too few pixels** | 17 more months have under 10 % of the usual pixels; the lowest has **2 pixels**. 16 of the 17 fall in June–October |
| **Usable June–October months** | Only 2 to 4 of 5 in every year |
| **Number of images changes** | 38–43 per year up to 2021, then 69–81 from 2022, when Landsat 9 was added. Year-to-year changes can partly come from this |
| **Yearly values depend on the method** | 2019 NDVI: 0.336 in the yearly file, 0.395 as the mean of the monthly file. 2024: Landsat EVI falls to 0.240 while MODIS EVI stays at 0.310 |
| **Source not stated** | Only the yearly NDVI file names its source (Landsat 8/9). No file states the boundary, cloud mask or crop mask |

Prefer the monthly files with the pixel filter. Do not use the yearly means as yield features.

### 3.4 Soil classification (from `data.zip`)

- **Content:** 3 polygons and only **2 soil classes**: `Vp42-3a` (dominant soil Vp, Vertisol) and `Lc5-2b` (dominant soil Lc, Luvisol).
- **Source, from its metadata:** FAO Digital Soil Map of the World (DSMW), clipped to a "sindnur" outline. It is a world map at about 1:5,000,000.
- **⚠️ Misleading column:** `SQKM` (23,433; 16,032; 3,401) is the size of the original world-map polygons. It is not area inside Sindhanur, which is 1,616 km² in total.
- **No** pH, nitrogen, phosphorus, potassium or organic carbon.
- **Licence unclear:** the map's own notes carry an FAO/UNESCO "all rights reserved" line, while another listing calls it unrestricted. Confirm with FAO.
- **Privacy:** the `.xml` files contain a computer and folder name. Do not publish them.

### 3.5 Groundwater

- **Units:** metres below ground level (mbgl); a larger number means deeper water.
- **Quality:** no missing levels, all dates valid, all coordinates inside the Sindhanur area.

| Finding | Detail |
|---|---|
| **Few stations** | 2 to 7 per season. No station covers every year; Sindhnur and Turvihal are closest (28–29 years) |
| **Station set changes** | An average of "all stations" would jump when stations start or stop. Compare each station with itself |
| **Similar names** | Jawalgera (to 2013) and Jawalgeri (from 2013) are about 0.6 km apart; Hanchinal and Hanchinhal about 2 km. Possibly replacement wells. _Not merged; CGWB must confirm_ |
| **Suspicious values** | Jawalgeri: 20.2 m (Nov 2017) and 21.9 m (Nov 2019), against a usual 2.5 m. Chikbergi: 9.2 m (Nov 2019), against 1.1 m. Kept, not removed. These could be pumping effects or errors |
| **Post-monsoon deeper than pre-monsoon** | 21 of 119 pairs. Unusual, worth checking |
| **Dates look nominal** | 115 of 136 pre-monsoon dates are exactly 25 May. Treat them as "May", not as exact days |

### 3.6 Canals

- **Survey of India (SOI) list:** 140 lines, 718 km in total. 111 have no name, 3 have length 0.0 km, 8 IDs occur twice, and no survey date is given.
- **Bharat Maps list:** 52 lines, 211 km, all unnamed and all "Minor, Unlined". Main and branch canals are absent, so it is incomplete.
- **Never add the two lists:** they describe the same area and probably overlap.
- **No time information:** neither says when or how much water flowed.

### 3.7 Wheat, Rabi (`Wheat.xls`)

**The file is not an Excel workbook.** It is one HTML table saved as `.xls`, so Excel libraries reject it. `analysis/des_report.py` reads it with Python's own HTML parser and refuses anything it does not recognise.

| Check | Result |
|---|---|
| Source | Not named in the file. The table has the same structure and id (`apyreport`) as the DES crop portal's reports, so we infer DES. **Its values were not compared with the portal** |
| Content | One table: Karnataka, Raichur, Wheat, Rabi. No other district, crop or season |
| Level | **District.** No taluk column and no Sindhanur figures |
| Years | 8, 2015-16 to 2022-23, no gap. 2014-15 is not in the file; why is not known |
| Missing values, duplicates | None |
| Units | Hectares, tonnes, tonnes/hectare, as stated in the headings |
| Yield = production ÷ area | Agrees in all 8 years after rounding (largest difference 0.005 t/ha) |
| Overlap with the team's crop CSV | None: that file has no wheat |

| Year | Area (ha) | Production (t) | Yield (t/ha) |
|---|---|---|---|
| 2015-16 | 416 | 165 | 0.40 |
| 2016-17 | 369 | 348 | 0.94 |
| 2017-18 | 391 | 315 | 0.81 |
| 2018-19 | **25** | 24 | 0.96 |
| 2019-20 | 132 | 126 | 0.95 |
| 2020-21 | 139 | 87 | 0.63 |
| 2021-22 | 88 | 114 | 1.30 |
| 2022-23 | 172 | 123 | 0.72 |

**Statistics (t/ha):** mean 0.84, median 0.87, minimum 0.40, maximum 1.30, sample standard deviation 0.27, n = 8.

- **⚠️ Very small crop:** 25 to 416 ha in the whole district (median 156 ha). A few farms, or a few crop-cutting experiments, can move a year's yield a lot. The app shows a warning for this.
- **Every year counts equally,** as for the other crops. 2018-19 therefore weighs as much from 25 ha as 2015-16 does from 416 ha. Weighted by area, the mean would be 0.75 t/ha.
- **Use:** enough for the historical average (at least 3 years needed). **Not enough for a model** (20 years needed).

## 4. Time and place alignment

| Dataset | Place | Years | Kharif seasons shared with the 9 crop years |
|---|---|---|---|
| Crop yield | Raichur district | 2014–2022 | – |
| IMD weather | Grid cells around Sindhanur | 1991–2025 | 9 |
| POWER | One point in Sindhanur | 2010–2025 | 9 |
| NDVI / EVI | Sindhanur | 2015–2025 | **8** |
| Groundwater, post-monsoon | Sindhanur wells | 1994–2023 | 9, with changing stations |
| Canals, soil | Sindhanur | Undated | Constant, so no year-to-year signal |

- **Place mismatch:** the label is for a whole district of about 8,400 km². Every feature describes Sindhanur or one point in it. Sindhanur is largely canal-irrigated; much of the rest of the district is rainfed.
- **Time mismatch:** one yield per season must be matched with **one** seasonal summary. Joining it to daily rows would create thousands of fake "samples".
- **Crop year:** 2014-15 means Kharif 2014 and Rabi 2014-15. Calendar-year NDVI means mix two crop years.
- **A longer yield record does not lengthen the satellite file:** with the 26-year record, the team's NDVI still overlaps only 8 Kharif seasons.

## 5. ML suitability

| Dataset | Class | Reason |
|---|---|---|
| Crop production: rice Kharif | **1. Training target** (Raichur district only) | Good label, but 9 years. **Not trainable yet** |
| Crop production: wheat Rabi (`Wheat.xls`) | 1. Target, weak | 8 years and very small areas. Historical average only |
| Crop production: maize, groundnut | 1. Target, weak | 9 years and very small areas |
| Crop production: cotton | **4. Currently unusable** | Bales; no documented weight per bale in the data |
| Crop production: ragi, other pulses, single-year series | **4. Unsuitable** | 1–5 years, or a few hectares |
| IMD rainfall and temperature (already in project) | **2. Potential feature** (main) | 35 years. Needs extraction for the whole district |
| NASA POWER daily | **2. Potential feature** (backup) | Adds humidity, wind and dew point. Rainfall and temperature repeat the IMD signal |
| Monthly NDVI / EVI | **2. Potential feature**, later | 8 shared seasons, cloud gaps, Sindhanur only. Useful now as a vegetation indicator |
| Yearly NDVI / EVI (3 files) | **3. Supporting** | Calendar-year means; only for cross-checking |
| Groundwater, pre and post monsoon | **3. Supporting** (possible feature later) | Few, changing stations; not a measure of irrigation |
| SOI canals | **3. Supporting / geospatial** | Map context |
| Bharat Maps canals | **3. Supporting / geospatial** | Incomplete; cross-check only |
| Soil classification (FAO) | **3. Supporting**, very coarse | 2 classes, constant over time, licence unclear |

### 5.1 Raichur district model

**Not reliable today.** The validator reports 12 series and 0 ready.
- With 9 years and a 5-year test set, only 4 years would be left for learning.
- Rice Kharif area grew by about 75 % in this period (97,935 to 170,697 ha), so trend and weather cannot be separated with so few points.

**With the 26-year record**, rice Kharif, rice Summer, jowar Rabi, maize Kharif, bajra Kharif, groundnut Kharif and tur Kharif could reach up to 24 usable years. Even then:
- use only 1 or 2 features per model;
- expect a simple trend to be hard to beat;
- label results as a district estimate;
- rainfall from the cells around Sindhanur must be replaced by a district average.

### 5.2 Sindhanur model

**Not possible.** It needs Sindhanur yields, and we have none. Giving Sindhanur weather to a district model does not produce a Sindhanur prediction. It only changes the input, and nothing would show whether the answer is right.

## 6. Missing data

| Priority | Missing | Why it matters |
|---|---|---|
| 1 | Raichur yields for 1997–2013 | Unlocks the district model |
| 2 | Sindhanur yields (taluk, hobli or gram panchayat) | Unlocks any local model |
| 3 | Canal releases by season | Drives irrigated paddy more than local rain |
| 4 | District-average IMD rainfall | The present cells cover only the Sindhanur part |
| 5 | Satellite details: boundary, masks, script | Needed to trust the NDVI series |
| 6 | NDVI before 2015 | Needed to overlap with a longer yield record |
| 7 | Soil tests (pH, N, P, K, organic carbon) | Needed for crop suitability |
| 8 | Farm-level yields | Needed for any field-level claim |

## 7. Possible sources

"Verified" means the page itself was opened on 2026-12-15. "Listed" means it was seen only in search results. Nothing from this table has been added to the project.

| Source | What it offers | Status |
|---|---|---|
| [DES crop portal](https://data.desagri.gov.in/website/crops-apy-report-web) | Raichur yields, 1997-98 to 2022-23 | ✅ Verified, including coverage and units. [Policy](https://desagri.gov.in/website-policies/): permission by email before reproduction |
| [data.gov.in crop statistics](https://www.data.gov.in/resource/district-wise-season-wise-crop-production-statistics-1997) | The same kind of data as one CSV, open-data licence | 🟡 Page verified; the file server times out from our network |
| data.gov.in, Karnataka DES: gram panchayat and hobli average yields ([Rabi 2010](https://karnataka.data.gov.in/catalog/district-wise-hobli-level-and-gram-panchayat-level-average-yield-data-rabi-season-2010), [Summer 2017-18](https://www.data.gov.in/catalog/hobli-grama-panchayat-level-average-yield-data-summer-season-2017-18), [Summer 2018-19](https://www.data.gov.in/catalog/grama-panchayat-level-average-yield-data-summer-season-2018-19)) | **Best lead for Sindhanur labels**: crop-cutting yields below taluk level | 🟡 Listed. Whether Raichur and Sindhanur are included is **not confirmed** |
| [Crop survey, Sindhanur hobli, Rabi 2021-22](https://karnataka.data.gov.in/resource/crop-survey-sindhanura-hobli-sindhanur-taluk-raichur-district-karnataka-rabi-season-2021) | Crop areas, not yields | 🟡 Listed |
| [Tungabhadra Board water use](https://tbboard.gov.in/irrigation-wing/details-of-utilisation-of-water-during-the-years-from-1976-77-to-2020-21/) | Yearly inflow and irrigation drawals, 1976-77 to 2025-26, in Tmcft. State totals, **not** the Left Bank Canal or Sindhanur alone | ✅ Verified. Its robots.txt asks automated tools to stay out, so a person should collect it and read the site's copyright policy |
| [MODIS MOD13Q1](https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MOD13Q1) | NDVI and EVI every 16 days since February 2000; no restriction on reuse | ✅ Verified. Needs an Earth Engine account |
| [Landsat 5](https://developers.google.com/earth-engine/datasets/catalog/LANDSAT_LT05_C02_T1_L2) | 1984–2012, public domain | ✅ Verified. Needs an Earth Engine account |
| [Raichur District Irrigation Plan](https://pmksy.gov.in/mis/Uploads/2016/20161220035029066-1.pdf) | Taluk areas and irrigation | ✅ Opened. ⛔ **Its Sindhanur yield table is not usable**: it lists 114,856 kg/ha and covers one period |
| [Samrakshane](https://samrakshane.karnataka.gov.in/) (crop insurance) | Based on crop-cutting yields | 🟡 Page opens; no public yield report was confirmed |
| ICRISAT District Level Data | District yields from 1966 | ⛔ Times out; not verified |

## 8. Safe integration

- `Wheat.xls` was copied byte-identical to `data/raw/crop-yield/` with `import_bundle.py`. The original is unchanged.
- The 12 prepared files are in `data/raw/crop-yield/` and `data/raw/team-bundle/{satellite,nasa-power,groundwater,canals}/`, byte-identical, with checksums in `IMPORT_*.json` and notes in `SOURCES.md`.
- Nothing in `Apex_app/data/` or `data.zip` was moved, renamed or changed.
- Checks and cleaned tables go only to `data/derived/`.
- Git ignores raw data, derived data, the root `/data/` folder and archives. No dataset is staged.

## 9. Recommended next steps

1. **Get the long yield record.** Email DES for permission, or download the data.gov.in file from another network. Include Summer rice, jowar, gram, tur, bajra and sunflower.
2. **Look for Sindhanur labels.** Open the gram panchayat yield files and check for Raichur rows. Also ask the [District Statistical Office, Raichur](https://raichur.nic.in/en/district-statistical-office/) for crop-cutting results by year.
3. **Ask the team** which boundary, cloud mask and crop mask the satellite files used, and for the licence and origin of every file.
4. **Download the empty ZIP again** and import it with `analysis/import_bundle.py`.
5. **Collect canal water data** by hand from the Tungabhadra Board, if its policy allows.
6. **Extract IMD rainfall for the whole district.**
7. **Run `validate_yield_data.py`.** Train only the series it marks ready, starting with rice Kharif and 1 or 2 weather features, and only after approval.
8. **Extend NDVI back to 2000** with MODIS once the yield record is in place.

Until then, the app can show rainfall, the provisional drought index and NDVI as indicators. It also shows past district averages for Rice Kharif and Wheat Rabi, labelled as historical. It must not show yield predictions.

## 10. How this was checked

- `analysis/bundle_data.py`: headers, dates, ranges, duplicates, pixel counts.
- `analysis/validate_yield_data.py`: crop units, yields, outliers and readiness.
- One-off read-only comparisons: prepared files against `data.zip`, POWER against IMD and the earlier POWER file, NDVI against EVI, and stations against their own history.
- `analysis/des_report.py` and `analysis/tests/test_des_report.py`: the Wheat report, its units, years, yields and statistics.
- `analysis/tests/test_dataset_bundle.py`: automatic tests, including the real files.
