# Apex OrbitalX: Phase 4 feasibility report

_2026-12-15. Data audit, exploratory analysis and modelling plan for Paddy (Rice) Kharif, Wheat Rabi and Sugarcane. **No model was trained.** No value was filled in, changed or invented._

## 1. Decision

**Actual ML training cannot begin.** No crop has enough real yield observations.

| Crop | Real yearly observations | Needed at least | Classification |
|---|---|---|---|
| Paddy (Rice), Kharif | **9** | 20 | **INSUFFICIENT DATA** |
| Wheat, Rabi | **8** | 20 | **INSUFFICIENT DATA**, and also **data quality issues**: only 25–416 ha in the whole district |
| Sugarcane | **0** | 20 | **INSUFFICIENT DATA** |

These are the observations in the project's Raichur files. Neighbouring districts are reported separately in §9.

- **Owner decisions (2026-12-15):** keep the 9 paddy years and do not request the 17 older ones now; investigate neighbouring districts (§9).
- **Paddy has a possible path.** Koppal, Ballari, Yadgir and Kalaburagi give 89 unflagged district years from 24 usable years. That could be enough to **test** one simple model, with Raichur as the test district. Rainfall and temperature are now ready for all of them (§9.10). Canal records exist, but have too few complete years so far (§9.11).
- **Wheat and Sugarcane have no useful path for Raichur now**, even with neighbours (§9.2).
- **A Sindhanur prediction is not possible for any crop.** There is no Sindhanur yield record.
- The historical averages already in the app stay the right choice for now.

## 2. What counts as one observation

One observation is **one crop, one season, one year, for the whole of Raichur district**.

We have 12,784 days of rainfall and 111 usable months of NDVI. Each season must still be summarised into one row, because it has only one yield. Joining 153 daily rows to one yield would give 153 copies of the same answer, not 153 observations. A model tested on such copies looks accurate and has learned nothing.

| Crop | Daily weather rows inside its seasons | Independent yield observations |
|---|---|---|
| Paddy Kharif (Jun–Oct) | 9 × 153 = 1,377 | **9** |
| Wheat Rabi (Oct–Feb) | 8 seasons, about 1,210 | **8** |
| Sugarcane | – | **0** |

## 3. Dataset audit by crop

| | Paddy (Rice) Kharif | Wheat Rabi | Sugarcane |
|---|---|---|---|
| File | `raichur_crop_production_long.csv` | `Wheat.xls` (HTML report) | none |
| Area covered | Raichur **district** | Raichur **district** | – |
| Years | 2014-15 to 2022-23, no gap | 2015-16 to 2022-23, no gap | – |
| Other seasons in the data | Rabi: 1 year. Summer: none, although Sindhanur grows it | none | – |
| Units | ha, t, t/ha | ha, t, t/ha | – |
| Missing values, duplicates | none | none | – |
| Yield = production ÷ area | agrees in all years | agrees in all years | – |
| District crop area | 90,242–187,324 ha | **25–416 ha**, median 156 | – |
| Source | Inferred: DES. All 9 years matched the portal | Inferred: DES. All 8 years matched an open copy of the portal (§9.3) | – |
| Term used | "Rice"; milled or paddy weight **not stated** | "Wheat" | – |

The Raichur contingency plan (ICAR-CRIDA, 2011) supports this picture. It lists paddy only as an **irrigated** crop. It does not list wheat or sugarcane among the district's major crops.

### 3.1 Weather and satellite data

| Data | Place | Years | Seasons shared with yields | Main limitation |
|---|---|---|---|---|
| IMD rainfall | 9 grid cells around Sindhanur | 1991–2025 | Paddy 9, Wheat 8 | Covers only part of the district. 2002 and 2003 are suspect |
| IMD temperature | 4 cells of 1° over the district | 1991–2025 | 9 and 8 | Coarse |
| NASA POWER | One point | 1991–2025 | 9 and 8 | Modelled. Repeats the IMD signal |
| NDVI / EVI, monthly | Sindhanur average | 2015–2025 | Paddy **8**, Wheat 8 | All land cover together, no crop mask. 21 of 132 months unusable |
| Groundwater | 2–7 wells, Sindhanur | 1994–2025 | Changing wells; no pre-monsoon data in 2020 and 2021 | Not a measure of irrigation |
| Soil, canals | Sindhanur | Undated | – | Constant, so they cannot explain change between years |
| **Canal releases** | Tungabhadra Dam, all canals together | 2006–2026 | Paddy **5** complete (2014, 2018, 2020–2022) | **The most important driver for irrigated paddy.** Gaps and errors, see §9.11 |

## 4. Exploratory analysis

All numbers come from `analysis/phase4_audit.py`. With 8 or 9 points they are descriptions, not findings.

### 4.1 Yield distribution (t/ha)

| | Paddy Kharif (n = 9) | Wheat Rabi (n = 8) |
|---|---|---|
| Mean / median | 3.40 / 3.28 | 0.84 / 0.87 |
| Minimum / maximum | 2.68 (2018-19) / 4.02 (2016-17) | 0.40 (2015-16) / 1.30 (2021-22) |
| Standard deviation | 0.49 (14 % of the mean) | 0.27 (32 % of the mean) |
| Outliers (robust z over 3.5) | none | none |
| Trend with time (Spearman) | 0.15, p = 0.71 | 0.26, p = 0.54 |

- **No clear trend** in either series. Nine years are too few to separate slow improvement from luck.
- **Wheat swings twice as much** as paddy. With so little land, much of this may come from a few farms or a few crop-cutting experiments, not from weather.

### 4.2 Relations between features and yield

Spearman rank correlation, with exact p-values from all possible orderings.

| Feature (season) | Paddy: with yield | p | Paddy: with year | Wheat: with yield | p | Wheat: with year |
|---|---|---|---|---|---|---|
| Rainfall | 0.40 | 0.29 | 0.40 | 0.02 | 0.98 | 0.81 |
| Longest dry spell | −0.40 | 0.29 | −0.33 | 0.48 | 0.24 | −0.17 |
| Days ≥ 35 °C | −0.04 | 0.92 | −0.48 | −0.38 | 0.35 | −0.48 |
| Mean daily maximum | −0.63 | 0.08 | −0.73 | −0.17 | 0.70 | −0.76 |
| Mean daily minimum | −0.35 | 0.36 | −0.47 | −0.10 | 0.84 | 0.02 |
| NDVI (8 seasons) | 0.43 | 0.30 | 0.60 | 0.07 | 0.88 | 0.86 |
| EVI (8 seasons) | 0.43 | 0.30 | 0.60 | 0.00 | 1.00 | 0.81 |
| Crop area | 0.23 | 0.55 | 0.82 | −0.76 | 0.04 | −0.57 |

- **No relation is established.** Eight features were tried per crop, so a p-value must be below 0.00625 (0.05 ÷ 8) to count. The smallest are 0.076 and 0.037.
- **Wheat area is a trap.** Yield is production ÷ area, so an error in area creates this negative relation by itself.
- **Many features also change with the year** (last column of each crop). With so few years, "it got cooler" and "farming improved" cannot be told apart.
- **Choosing the best-looking feature here would be a mistake.** It would fit noise. Features must be fixed in advance for agronomic reasons (§5).

**How many years are needed to see a real relation?** (5 % significance, 80 % chance of finding it)

| True correlation | 0.8 | 0.7 | 0.6 | 0.5 | 0.4 |
|---|---|---|---|---|---|
| Years needed | 10 | 14 | 20 | 30 | 47 |

With 9 years, only an extremely strong relation would be visible.

### 4.3 Error of plain averages

Any model must beat these values. They are simple arithmetic, not a trained model.

| Mean absolute error (t/ha) | Paddy | Wheat |
|---|---|---|
| Average of all other years | 0.46 | 0.23 |
| Average of earlier years only | 0.52 (6 years scored) | 0.25 (5 years scored) |
| Previous year's yield | 0.64 | 0.35 |

### 4.4 Can weather and satellite data be aligned to the season?

- **In time: yes for weather.** Every season has complete daily rainfall and temperature. For satellite data, Wheat is good (4–5 of 5 months). Paddy is poor: only **2–4 of 5** months are usable because of monsoon cloud, and different months are missing each year. The seasonal averages are therefore not fully comparable.
- **In place: only partly.** The yield describes the whole district. Rainfall, NDVI and EVI describe Sindhanur. NDVI also mixes all crops, so it is not "paddy NDVI".
- **Season window to review:** the pipeline uses June to October for Kharif. The district plan gives June as the paddy sowing window. Late transplanting would push grain filling and harvest past October. The real calendar must be confirmed before training.

### 4.5 Leakage risks

| Risk | Rule |
|---|---|
| Production, or anything calculated from it, as a feature | Forbidden: it contains the answer |
| Reported yield as a feature | Forbidden |
| Final crop area | Known only after the season, and it is part of the yield formula. Do not use |
| Daily or monthly rows as separate samples | Forbidden: the same yield would be in training and test |
| Random split of years | Forbidden: a model would learn from the future |
| Choosing features or settings by looking at test years | Forbidden |
| Scaling, trend or averages computed on all years | Must be computed on training years only |
| Full-season weather in a "forecast" | Allowed only for an **end-of-season estimate**. An early forecast may use only data available on its issue date |
| Section 4.2 of this report | The 9 paddy years have now been looked at. Features must not be chosen from that table |

## 5. Recommended features

Fixed in advance from agronomy, **not** from section 4.2. Order = priority.

| Crop | With 20–24 years: use **one** | Add later, when there are more years | Not yet |
|---|---|---|---|
| Paddy Kharif | **Canal release** or reservoir storage for the season, once obtained. Until then: season rainfall | Days ≥ 35 °C around flowering; longest dry spell | NDVI/EVI without a crop mask; soil (constant); area |
| Wheat Rabi | Mean maximum temperature from December to February (wheat is sensitive to heat during grain filling) | October–November rainfall; post-monsoon groundwater from wells with a full record | The same |
| Sugarcane | Cannot be decided: no data | Annual rainfall, heat, canal supply over the 12-month crop | – |

The limit is one feature per 10 development years. With 24 years, 5 are kept for testing, so 19 remain: **one** feature.

## 6. Model candidates

| Model | Today (9, 8 and 0 years) | With 20–24 years | Why |
|---|---|---|---|
| **Historical mean** | ✅ Suitable, already in the app | ✅ Required comparison | Needs no training |
| **Linear trend / Ridge regression** | ⛔ No: after a 5-year test, 4 or fewer years are left | ✅ **Recommended**, with 1 feature | Few parameters. Errors are easy to explain |
| **Random Forest** | ⛔ No | ⛔ Not recommended | Each tree splits the data into small groups. With about 19 years it mostly repeats averages. It cannot predict beyond the yields it has seen |
| **XGBoost** | ⛔ No | ⛔ Not recommended | Many trees and settings. With this few rows it learns noise, and choosing its settings needs more validation data than exists |

As a working rule (our judgement, not a law): consider Random Forest only from about 100 real rows of the **same crop** covering at least 15 years, and XGBoost from about 200. Raichur alone will never reach this with yearly data.

## 7. Validation strategy

For one crop at a time. Paddy, Wheat and Sugarcane are never mixed.

1. **Keep the last 5 years as a test set.** Use it once, at the very end.
2. **Rolling validation on the earlier years.** Learn from the first 10 years and predict year 11; learn from 11 and predict year 12; and so on.
3. **Split by agricultural year.** If several districts are used, all districts of one year stay on the same side, and whole districts are also left out (§9.8).
4. **Learn everything on training years only:** averages, trend, scaling and settings.
5. **Compare** with the historical mean, the trend and the previous year. Report MAE and RMSE in t/ha. R² on 5 test years is unstable: report it, do not decide by it.
6. **Accept a model only if** it beats the best simple comparison in validation on both MAE and RMSE. Otherwise keep the historical mean and say so.
7. **Report the number of years** and the year-by-year errors with every result.

| Paddy record | Usable years | Development / test | Validation years | Possible? |
|---|---|---|---|---|
| Today | 9 | 4 / 5 | 0 | ⛔ |
| Official 26-year record | up to 24 (2002 and 2003 excluded for suspect rainfall) | 19 / 5 | 9 | ✅ one simple model |

## 8. What is missing

| Crop | Exact real observations needed | Possible source | Notes |
|---|---|---|---|
| **Paddy (Rice) Kharif** | Area, production and yield for Raichur, **1997-98 to 2013-14 (17 years)**. **Not requested for now (owner decision)** | [DES crop portal](https://data.desagri.gov.in/website/crops-apy-report-web); coverage confirmed (`YIELD_MODEL_REPORT.md` §2.1) | If this is taken up later: ask DES for permission by email, and ask whether "Rice" is milled or paddy weight |
| | Seasonal **canal releases** of the Tungabhadra Left Bank Canal, same years | Partly found (§9.11). Best source for the rest: Tungabhadra Board annual reports | More useful than any extra weather variable |
| | District-average IMD rainfall | IMD grid (same source as now) | Replaces the cells around Sindhanur |
| **Wheat Rabi** | At least 12 more years for Raichur | Found: the open copy has 1997-98 to 2022-23 (§9) | The label is weak: under 1,000 ha since 2014-15 |
| | Better: wheat yields from districts that grow much more of it | Found: Vijayapura, Bagalkote, Kalaburagi, Koppal | See §9 |
| **Sugarcane** | At least 20 years of **independent** yields | The open copy has 19 Raichur years, but with tiny areas and copied yields (§9.5). Better: sugar mills; Commissionerate of Sugar | The report must state if yield is cane weight, and how ratoon crops are counted |
| **All, for Sindhanur** | Taluk, hobli or gram panchayat yields for several years; or farm records (crop, season, area, harvested weight, year) | Karnataka DES crop-cutting results; the District Statistical Office; farmers, with consent | The only way to a Sindhanur claim |

## 9. Neighbouring Karnataka districts

### 9.1 Owner decisions (2026-12-15)

1. **The 17 older Raichur paddy years are not requested for now.** Work continues with the 9 valid Kharif years. No label is filled in.
2. **Neighbouring districts may be investigated.** Every row keeps its own district. No row is relabelled as Raichur or Sindhanur. No model is trained yet.

### 9.2 Result

| Crop | Do neighbours help? | Why |
|---|---|---|
| **Paddy Kharif** | **Yes, on paper. Not ready yet** | 89 unflagged district years from 24 usable years. Good records in Koppal, Ballari and Yadgir. Weather is ready (§9.10). Canal records have too few complete years (§9.11) |
| **Wheat Rabi** | **Partly** | 112 unflagged district years, but Raichur grows almost no wheat now. A model could not be checked usefully for Raichur |
| **Sugarcane** | **Not recommended** | Many yields look like one value used for several districts. Raichur has only 1 unflagged year |

**Neighbours add rows, but few new years.** The classifications in §1 stay the same: they describe Raichur data.

### 9.3 Source

| | |
|---|---|
| Source | [India Data Portal, "Area, Production, Yield"](https://ckan.indiadataportal.com/dataset/area-production-yield-apy): a copy of the DES crop report, 1997-98 to 2022-23, and of UPAG, 2013-14 to 2024-25 |
| Licence | The dataset page shows the Open Data Commons Attribution License. DES itself asks for permission by email. **This is not settled**: do not publish the data |
| Local copy | `data/raw/neighbour-districts/` (git-ignored), apart from the files used by the app |
| Check against our files | All 9 Paddy Kharif and all 8 Wheat years for Raichur are **equal**. This also supports the DES origin of `Wheat.xls` |
| DES against UPAG | All 1,163 shared rows are equal. They are copies of the same statistics, **not a second confirmation** |
| Quality | Units are uniform. No duplicates or missing values in the DES copy. Yield = production ÷ area in all rows |

### 9.4 Availability

Crop years / median area (ha) / yield range (t/ha). **Bold** = enough years and area to be useful.

| District | Paddy Kharif | Wheat Rabi | Sugarcane |
|---|---|---|---|
| Raichur (for comparison) | 9 / 143,692 / 2.68–4.02 | 25 / 2,307 / 0.23–1.30 | 18 / 138 / 65.6–102.6 |
| Koppal | **25 / 39,882 / 3.10–4.71** | **25 / 6,985 / 0.11–1.28** | 20 / 1,566 / 62.7–100.7 |
| Ballari, to 2021-22 | **25 / 76,010 / 2.84–4.43** | 25 / 889 / 0.13–3.02 | **23 / 5,660 / 57.0–129.2** |
| Yadgir, from 2010-11 | **13 / 57,955 / 1.33–3.80** | 13 / 320 / 0.59–1.56 | 13 / 862 / 69.4–96.9 |
| Kalaburagi, to 2009-10 | **13 / 32,457 / 1.32–2.71** | **13 / 20,333 / 0.33–1.09** | **11 / 7,944 / 32.3–95.0** |
| Kalaburagi, from 2010-11 | 13 / 3,720 / 1.59–4.38 | **13 / 10,979 / 1.02–2.09** | **13 / 25,629 / 38.0–96.0** |
| Vijayapura | 26 / 62 / 1.07–3.32 | **26 / 51,678 / 0.48–1.13** | **24 / 35,382 / 50.4–114.0** |
| Bagalkote | 24 / 74 / 1.58–3.30 | **25 / 22,675 / 0.89–2.00** | **23 / 82,455 / 70.2–114.0** |

Vijayanagara has one year (2022-23). Raichur Wheat and Sugarcane also have 1997-98 for the undivided district.

### 9.5 Quality problems

- **District boundaries changed.** Three names cover a larger area in early years: Raichur (with Koppal, to 1997-98), Kalaburagi (with Yadgir, to 2009-10) and Ballari (with Vijayanagara, to 2021-22). Kalaburagi paddy falls from 39,593 to 3,033 ha in 2010-11 for this reason. The audit treats old and new areas as separate units.
- **Paddy area jumps in 2018-19** in Raichur, Koppal, Ballari and Yadgir together. The median area of 2018–22 is 36–75 % above 2014–17. The cause is unknown. It may be a change in counting, so ask DES before using these years together.
- **Copied yields.** In sugarcane, 150 of 623 Karnataka rows (24 %) share their yield with at least two other districts in the same year. In 2020-21, 11 of 30 districts report 96.0 t/ha, Raichur included. These look like one estimate used for several districts. Also, 85 % of all sugarcane yields are a whole tonne or a whole tonne × 0.95. Paddy has no such group; in wheat all 35 such rows come from districts with 82 ha or less.
- **Small areas.** A yield from under 1,000 ha is flagged. This removes paddy in Vijayapura and Bagalkote, and most wheat in Yadgir. Raichur wheat falls from 4,158 ha (1998-99) to 172 ha (2022-23).
- **"Total" rows** are sums of the seasons. They are left out.
- **"Rice"** is still not defined as milled or paddy weight.

### 9.6 Are the districts comparable with Raichur?

| | Finding |
|---|---|
| Crop, season, year, units | **Comparable.** Same source, same definitions |
| Climate zone | The contingency plans place Koppal and Ballari in the Northern Dry Zone, and Raichur and Yadgir in the North Eastern Dry Zone. One [published study](https://epubs.icar.org.in/index.php/JFS/issue/download/4850/1741) places **Sindhanur in the Northern Dry Zone** |
| Irrigation | **Koppal is the closest match.** The [Tungabhadra Left Bank Canal](https://www.nwda.gov.in/upload/uploadfiles/files/Chapter%208(1).pdf) serves both Koppal and Raichur, including Sindhanur. [Upper Krishna](https://en.wikipedia.org/wiki/Upper_Krishna_Project) serves Yadgir, Kalaburagi, Vijayapura, Bagalkote and another part of Raichur. Ballari's canals and the irrigated share per year were **not checked** |
| Yield level, paddy | Against Raichur in the same years: Koppal +0.41, Ballari +0.72, Yadgir −0.17, Kalaburagi −0.04 t/ha |
| Good and bad years, paddy | **Weak match.** Correlation with Raichur: Koppal 0.12, Ballari 0.24, Yadgir 0.28, Kalaburagi 0.35 (8–9 years, so very uncertain) |

**A warning for paddy:** a neighbour's real yield in the same year differs from Raichur's by 0.51–0.74 t/ha on average. Raichur's own historical average misses by only 0.46. So a neighbour is not a substitute for Raichur, even in the same canal system. Extra districts may still help a model learn the effect of heat or water, but this is not shown.

### 9.7 How much information is really added?

| | Paddy Kharif | Wheat Rabi | Sugarcane |
|---|---|---|---|
| Unflagged district years (without Raichur) | 89 | 112 | 87 |
| **Different years**, without 2002 and 2003 | **24** | **24** | **22** |
| Mean correlation of yearly changes between districts | 0.38 | 0.52 | 0.25 |
| Roughly equal to this many independent rows | 46 | 41 | 52 |

- Weather is largely shared by neighbours in a year, so **the number of years limits the model**, not the number of rows. The last line is a rough guide and probably optimistic.
- This is enough to **test** one simple model with one weather feature. It stays below the 100 rows set in §6 for Random Forest and far below the 200 for XGBoost.
- 2002 and 2003 were first excluded because of the Sindhanur rainfall. The district check in §9.10 shows this is not needed for the neighbours: Paddy has up to **26** usable years.

### 9.8 Validation plan if districts are added

1. One crop at a time. Raichur stays a **test district** and never enters training.
2. **Paddy, main test:** train on neighbours before 2014-15 (54 district years, 17 years; 15 without 2002 and 2003), then test once on Raichur 2014-15 to 2022-23 (9 years). Neither the district nor the years were seen before. In this test, the Raichur average may not be used as an input.
3. **Choose settings inside the training part** with two checks: leave out whole years, and leave out whole districts. All districts of one year stay together. Kalaburagi and Yadgir are left out **together**, because old Kalaburagi contains Yadgir.
4. **District as a feature:** use district conditions that also exist for a new district, such as irrigated share or climate zone. A plain district name cannot help for a district that was never in training. Keep the name in every row for grouping and reports.
5. **Compare** with the average of the training districts. Also show Raichur's own leave-one-out average (0.46 t/ha) as a demanding reference. Accept the model only if it beats both.
6. **Wording:** "district-level estimate, tested on Raichur". **Never a Sindhanur accuracy**: no independent Sindhanur yields exist.

### 9.9 Recommendation

1. **Paddy:** continue with Koppal, Ballari, Yadgir and undivided Kalaburagi. Use present Kalaburagi (median 3,720 ha) with caution. Rainfall and temperature are done. Before any training, get a longer canal record (§9.11).
2. **Wheat and Sugarcane:** do not add districts now. Keep the Wheat average; keep Sugarcane unavailable.
3. **Nothing from §9 is in the app, the baseline or the training files.**

**Also available, not used:** the same portal lists older Raichur paddy rows, so the 17 years may be there without a request to DES. They were **not downloaded**, because of decision 1. UPAG also has Raichur for 2023-24 and 2024-25 (Paddy Kharif 4.12 and 3.76 t/ha), and the downloaded DES rows include Raichur summer paddy for 2014-15 to 2022-23.

### 9.10 District weather (added 2026-12-15, owner approved)

`analysis/district_weather.py` gives daily rainfall, maximum and minimum temperature for 1991–2025, and Kharif season values. The source is IMD, as before. **No yield was read and no model was trained.**

**Same rule for every district:** the mean of the IMD grid cells, weighted by the area each shares with the district. Boundaries: [geoBoundaries](https://www.geoboundaries.org/), 2021 (ODbL licence). If a cell is missing, the day stays missing.

| District | Rain / temperature cells | Kharif rain, mean (range), mm | Days ≥ 35 °C, mean | Suspect rainfall years |
|---|---|---|---|---|
| Raichur | 21 / 4 | 529 (287–890) | 12 | 1999, 2003 |
| Koppal | 17 / 4 | 497 (255–888) | 6 | none |
| Ballari, with Vijayanagara | 25 / 5 | 465 (226–740) | 4 | none |
| Yadgir | 18 / 2 | 599 (353–1,073) | 14 | none |
| Kalaburagi | 29 / 4 | 659 (404–1,182) | 15 | 2003 |
| Kalaburagi, with Yadgir | 39 / 4 | 640 (387–1,147) | 15 | none |

**Checks**

- **Complete:** no missing day. All 89 neighbour and all 9 Raichur paddy years have weather, and none falls in a suspect year.
- **Same source files as before:** all 105 files are identical to the earlier download, and all 345,168 earlier Sindhanur values are equal.
- **Suspect years:** a cell is suspect if its annual rain is under half or over twice the median of the cells around it. A district year is suspect if such cells cover at least 10 % of it (our judgement). This cannot find an error shared by a whole area, so results should also be reported without 2002 and 2003.
- **Largest value:** 182 mm over Raichur on 2 October 2009. This is the real October 2009 flood. From 28 September to 3 October our total is 348 mm; a [published report](https://oldiwp.indiawaterportal.org/sites/default/files/iwp2/3_writeup_PAGE1_21_.doc) gives 403 mm for the district. Ours is 14 % lower, so extreme events may be somewhat smoothed.

**What this means for a model**

- **Temperature adds almost no difference between districts.** Yearly mean maximum temperatures correlate by 0.93 to 1.00, partly because districts share the same 1° cells. More districts do not give more information on heat.
- **Rainfall differs somewhat more** (correlation 0.69 to 0.95).
- **Total rain is a weak feature for irrigated paddy.** More rain is not always better: in 2009, a destructive flood alone brought about 348 mm in six days. **Canal releases matter more; see §9.11.**
- The older Sindhanur average follows Raichur rainfall closely (correlation 0.96), but it can differ by over 200 mm in one season (1998).

**Limits:** Harapanahalli taluk is not in this Ballari boundary. To our knowledge it joined Ballari around 2018, but we did not verify that or whether the yield figures include it. There is no shape for the smaller Ballari of 2022-23. Season dates still need confirmation (§4.4).

### 9.11 Canal releases (added 2026-12-15, owner approved)

**Result: a good official record exists, but it is too short and has too many gaps to train with today.**

**Source found:** [National Water Data Portal, daily reservoir data of Karnataka](https://nwdp.nwic.gov.in/dataset/reservoir-data-karnataka). The licence field says "Other (Open)", and the [copyright policy](https://nwdp.nwic.gov.in/footer/copyrightPolicy) allows free reproduction if it is accurate and names the source. It gives daily inflow, storage, river release and **canal withdrawal** for Tungabhadra Dam from June 2006 to today (6,730 days).

**Is it correct?** In good years, yes.

| Check | Our file | Published | Difference |
|---|---|---|---|
| Inflow, June 2023–May 2024 | 112.6 TMC | 114.6 (Tungabhadra Board) | −2 % |
| Canal use, 2023-24 | 106.8 TMC | 108.5 | −2 % |
| Inflow, 2024-25 | 492.7 TMC | 496.0 | −1 % |
| Canal use, 2024-25, without evaporation and system losses | 196.1 TMC | 194.4 | +1 % |
| River + canals, 9 September 2019 | 96,317 cusecs | 96,317 ([Central Water Commission](https://cwc.gov.in/sites/default/files/daily-bulletin-krishna-basin-2019-09-09-2019-08.00hrs.pdf)) | 0 |

1 TMC = one thousand million cubic feet. The Board's figures come from search extracts of its annual reports; its site refuses automated access, so we did not open the reports.

**Problems**

- **Wrong unit in 2019:** on 47 days of July to October, values were typed in thousands of cusecs (for example 3.204). An average would be far too low.
- **Impossible values** on 4 days, such as 73,192 cusecs on 1 September 2018. Normal full flow is about 11,000.
- **Missing days:** 101 of 123 in 2015; 18 to 39 in 2007, 2008, 2012, 2016 and 2017.
- Such days are flagged and left out. They are **not corrected or filled in**.

**Usable Kharif seasons** (1 July to 31 October, at least 90 % good days):

| Period | Usable years | Count |
|---|---|---|
| 2006–2013 (training part of §9.8) | 2006, 2009, 2010, 2011, 2013 | **5 of 8** |
| 2014–2022 (Raichur test years) | 2014, 2018, 2020, 2021, 2022 | **5 of 9** |
| After the DES yields | 2023 to 2026 | 4 |

**Why this is not enough**

1. Training needs at least 13 development years (§7). Only **5** have canal data before 2014.
2. The figure is the **total of all canals**, on both banks and for three states. It is not the Left Bank Canal that serves Sindhanur.
3. It describes Koppal, part of Raichur and, from the right bank, part of Ballari. **Yadgir and Kalaburagi use other dams.** For Narayanapur Dam the portal has only 96 days, all in 2026.

**Other sources checked**

| Source | What it has | Status |
|---|---|---|
| **Tungabhadra Board annual reports** | Water drawn per canal for each year. The 2020-21 report lists a use table from **1976-77 to 2020-21** | **Best lead.** The server refuses automated access (403); we did not work around it. A person can open the reports in a browser |
| [ADB report 43253-026](https://www.adb.org/sites/default/files/project-documents/43253/43253-026-pfrr-en_0.pdf) | Names a yearly table per canal, 1990-91 to 2009-10 (Annexure 2.1) | The table is **not included** in the published file |
| BharatWater-Data (Hugging Face) | Daily storage of 153 reservoirs, 1991–2026 | Needs a login and acceptance of terms. Not used |
| India-WRIS | – | Could not be reached by script |

**Recommendation:** open the Board's [2020-21 report](https://tbboard.gov.in/wp-content/uploads/2022/03/AR_2020-21.pdf) in a browser and save it, if its terms allow. If its table gives the **Left Bank Canal** per year, about 24 paddy years could get a canal value. We have not seen the table, so this is not certain. The yields were not compared with canal data, so that this feature is not chosen by looking at the answer.

Reproduce: `analysis/reservoir_audit.py --write`.

## 10. Work needed in our code before any training

1. `train_yield_model.py` reads only CSV files, so it does not see `Wheat.xls`. It must use `des_report.py`.
2. It fits Random Forest and XGBoost whenever the 20-year gate passes. Limit it to the simple models below the sizes in §6.
3. It lists crop area as a possible feature. Remove it (§4.5).
4. Confirm the Kharif window (§4.4).
5. ✅ Done: rainfall and temperature for whole districts (`district_weather.py`). The trainer does not read them yet.
6. Add a district column and the grouped validation of §9.8. The trainer handles only one district today.

None of this was changed: it belongs to the training step, which needs your approval.

## 11. Limits of this audit

- The DES source of both yield files is inferred, not stated in the files. Public reuse permission has **not** been obtained.
- §9 uses a third-party copy of the DES report. It was checked against our files for Raichur only. District contingency plans date from 2011.
- The limits of 20 years, 10 years per feature and 1,000 ha are judgements.
- Feature priorities in §5 are general agronomic reasoning. An agronomist, for example at UAS Raichur, should confirm them.

Reproduce: `backend\.venv\Scripts\python.exe analysis\phase4_audit.py --write` (standard library only; saves `data/derived/yield/phase4/phase4_audit.json`, git-ignored). Tests: `analysis\tests\test_phase4_audit.py`. For §9, use `neighbour_audit.py` and `district_weather.py` (`build`, `check`) with their tests in the same folders.
