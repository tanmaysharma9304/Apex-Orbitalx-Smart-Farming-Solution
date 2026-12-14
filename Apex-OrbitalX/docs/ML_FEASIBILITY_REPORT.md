# Apex OrbitalX: ML feasibility report (Phase 3, Step 3)

_2026-12-14. Scope: Sindhanur Taluk, Raichur district. Based on the data actually in `data/` (see `DATASET_INSPECTION.md`). **No model has been trained.** Nothing here is shown in the app._

## 0. Three kinds of method (used throughout)

| Kind | What it is | Needs labelled outcomes? | Example here |
|---|---|---|---|
| **Statistical index** | A fixed formula that compares a value with its own history | No | SPI, % of normal rainfall, NDVI anomaly |
| **Rule-based** | Expert thresholds written down explicitly (agronomy guides, Soil Health Card ranges) | No | Crop suitability score, today's spray/irrigation tasks (already in the app) |
| **Machine learning** | Parameters learned from many past (input → outcome) examples | **Yes, and enough of them** | Yield regression |

## 1. Dataset readiness

| Data | Status | Location | Ready for |
|---|---|---|---|
| IMD 0.25° daily rainfall, 1991–2025 (9 cells) | ✅ complete, lossless; 2002–03 suspect at the Sindhanur cell | `data/raw/imd-gridded-rainfall/` | SPI, rainfall features (after validation) |
| 3×3 comparison series | ✅ derived | `data/derived/` | Comparison only |
| ERA5 (rainfall, max/min temperature, ET₀) and NASA POWER (rainfall, max/min temperature, relative humidity), 1991–2025 | ✅ complete, modelled | `data/raw/` | Temperature and ET₀ features; rainfall cross-check |
| SoilGrids, 3 rural points | ⚠️ modelled, very wide uncertainty | `data/raw/soilgrids/` | Weak fallback prior |
| IMD 1° maximum/minimum temperature, 1991–2025 | ✅ complete, kept separate; agrees with ERA5/NASA POWER (r 0.90–0.95) | `data/raw/imd-gridded-temperature/` | Heat stress, future SPEI (**not SPI**) |
| Declared-drought records | ⛔ official orders not obtained; 3 news-reported years, unverified | `data/raw/drought-declarations/` | Context only, **not validation** |
| Verified crop requirements (numeric: pH, rainfall, temperature) | ⛔ FAO ECOCROP tool not working; unlicensed copy rejected; UAS Raichur Package of Practices not online | `analysis/crop_requirements.csv` (empty) | — |
| Raichur district crop guidance (ICAR-CRIDA / UAS Raichur 2011) | ✅ 36 cited rows: sowing windows, farming situations, canal-irrigation contingencies | `analysis/crop_reference_raichur.csv` | District-level rule-based guidance only |
| Crop yield / area / production | ⛔ **none** | — | — |
| NDVI / EVI | ⛔ none | — | — |
| Field boundaries, farm-level yields | ⛔ none (Phase 4 database work) | — | — |

**Scripts reviewed:** `spi.py`, `imd_rainfall.py` and `grid_compare.py` are standard-library only and checked (lossless extraction, checksums, SPI maths against closed-form values, gamma-fit check). Gaps in `spi.py`:
- It is fixed to the Sindhanur cell; it needs an option to choose the rainfall series.
- It does not yet carry the 2002–03 quality flag into its output.

## 2. Can Raichur district statistics support Sindhanur-specific predictions?

**No. Only district-level analysis.** Reasons:
1. **Mismatched units.** DES and ICRISAT publish one yield per district, crop, season and year. Sindhanur is one taluk of Raichur, and it is largely **canal-irrigated** (Tungabhadra Left Bank Canal command), while much of the district is rainfed. A district average mixes both, so it is not a good stand-in for Sindhanur.
2. **Boundary changes.**
   - Koppal district was carved out of Raichur in 1997, so pre-1997 "Raichur" figures cover a different area. ICRISAT's *apportioned* series corrects for this; the raw DES series does not.
   - Taluks were also reorganised around 2017–18 (Maski and Sirwar taluks were created); _verify the exact boundary effects_.
3. **Weak rainfall link for irrigated crops.** Paddy under canal irrigation depends on reservoir releases more than on local rainfall. A rainfall-driven yield model is therefore weakest exactly where Sindhanur matters most.
4. **Very few samples:**
   - DES 1997–2020s: about 25 values per crop and season.
   - ICRISAT apportioned 1966–2017/2020: about 50, but older years reflect very different technology.

Allowed use: a **Raichur district** yield estimate, clearly labelled as such, with uncertainty. **Never present it as a Sindhanur or field-level prediction.**

## 3. Feature and target definitions

### 3.1 Yield (district level, per crop and season)
- **Target:** district yield (kg/ha) = production ÷ area, per crop × season × year.
  - Crops: paddy, cotton, sorghum (jowar), bengal gram, sunflower, groundnut, pigeon pea (tur); these overlap with the app's crop list.
  - **Detrended target:** yield minus a linear or LOESS technology trend fitted **only on training years**.
- **Features:** at most 3–4 per model (rule of thumb: ≥ 10 samples per feature).
  - Seasonal rainfall total and SPI-3 at the key growth stage. These must be a **district** average, which means re-extracting all IMD cells inside a Raichur boundary polygon (data gap §5).
  - Heat days (maximum temperature ≥ 35 °C) during flowering (ERA5 or IMD temperature).
  - Seasonal ET₀ minus rainfall (water deficit).
  - Irrigated-area share, where ICRISAT provides it.
- **Samples:** about 25 (DES) or about 50 (ICRISAT) per crop. **Excluded:** years with unresolved data-quality flags, documented as excluded.

### 3.2 Drought risk (Sindhanur, monthly)
- **Index:**
  - SPI-3 and SPI-6 from IMD rainfall (1991–2020 baseline). SPI-1 is used only for April–November.
  - Categories (McKee): ≤ −2 extreme, −1.5 to −2 severe, −1 to −1.5 moderate drought.
- **Alternatives / companions:**
  - % of normal rainfall, using IMD categories: deficient −20 to −59 %, large deficient ≤ −60 %.
  - Cumulative seasonal deficit; dry-spell length (consecutive days < 2.5 mm).
- **No target and no training.** Evaluation instead: agreement with officially declared drought years for the taluk. That record is a data gap, used **only to check thresholds**, not to train anything.

**Status 2026-12-14:**
- **Series:** the IMD Sindhanur cell is primary, with 2002–03 flagged; the IMD 3×3 average is a mandatory sensitivity companion; ERA5 and NASA POWER are not used (see `DATASET_INSPECTION.md` §5).
- **Quality gates:** `spi.py` gates every month and timescale (G1–G4). SPI-3/6 pass all months; SPI-1 passes April–November only.
- **Validation impossible for now:** no official orders exist in hand, and a rainfall-only SPI does **not** reproduce the news-reported 2023 declaration. That declaration probably reflects other triggers (dry spells, crop condition, canal water), which is unverified.
- **Result:** SPI stays **PROVISIONAL**, meteorological drought only.
- **Temperature:** excluded from SPI. It is evaluated separately for heat stress and a future SPEI.

### 3.3 Crop suitability (Sindhanur, per farmer)
- **Inputs:**
  - Climate normals (IMD rainfall; ERA5 temperature).
  - **The farmer's Soil Health Card values** (pH, organic carbon, N/P/K), already captured in the app, with SoilGrids as a labelled fallback.
  - Irrigation availability (farmer input).
  - Season.
- **Rules:**
  - Crop requirement ranges (FAO ECOCROP; the regional crop-cultivation guides of the University of Agricultural Sciences, Raichur).
  - Score = share of requirements met, with the failing factors listed.
- **No target:** labelled "best crop" outcomes do not exist. Kaggle "crop recommendation" files are rejected: unknown provenance, possibly synthetic.

**Status 2026-12-14:**
- `analysis/suitability.py` is a tested rule engine. Every requirement row must cite a source, page and verification date, or loading fails.
- Output carries the label "Rule-based guidance (not an ML prediction)", lists failing and missing factors, and states whether the soil values are field-tested or modelled.
- The requirements table is **empty**: no verified source was obtainable, because the FAO ECOCROP tool returns nothing. **No guidance can be produced until verified values are added.**

**Update (UAS Raichur guidance, 2026-12-14):**
- The UAS Raichur Package of Practices was not found online.
- Instead, the official ICAR-CRIDA district contingency plan prepared with UAS Raichur (2011) provides **district-level** normal sowing windows (paddy, cotton, groundnut, red gram, bengal gram), soils and farming situations, and canal-water contingency measures.
- It gives **no** base fertiliser doses, crop durations or numeric soil/climate thresholds, and **no maize**.
- `suitability.sowing_options()` answers one question only: "which crops' normal Raichur sowing window covers this week, for this water regime?" Every result is labelled **"Raichur district guidance (not validated for Sindhanur)"** and cited to a page. Flagged rows (for example the bengal gram "June" misprint) are never used.
- The numeric requirements table stays empty, so the full suitability score (soil + climate) is still blocked.

### 3.4 Vegetation (later)
- NDVI/EVI anomaly: the field's value for a 16-day period against the same period in past years.
- A **vegetation indicator, not a disease diagnosis**.
- Needs field boundaries and an NDVI source (owner account).

## 4. Recommended methods and reasons

| Use-case | Recommended | Kind | Why not RF/XGBoost? |
|---|---|---|---|
| Drought | SPI-3/6 plus % of normal and dry spells | Statistical index | No labels; the WMO standard method is transparent and needs no training |
| Crop suitability | Transparent requirement-matching score | Rule-based | No labelled outcomes; farmers and experts can audit the rules |
| Yield (district) | **Trend baseline → ridge regression on 2–4 weather features**, with prediction intervals (residual bootstrap). Ship it **only if it beats the trend baseline** in validation. | ML (simple, regularised) | With 25–50 rows, tree ensembles overfit and their intervals are unreliable |
| Vegetation | NDVI z-score anomaly | Statistical index | No disease or stress labels |
| Field-level yield (future) | Gradient boosting / RF **only after** a few hundred farm-season records from the app (Phase 4+) | ML | Feasible only with field data |

## 5. Data gaps (and who can close them)

| Gap | Needed for | Source | Action |
|---|---|---|---|
| Raichur crop area, production and yield | Yield | ICRISAT DLD (apportioned); data.gov.in DES | **Owner** (registration or licence) |
| Raichur district boundary polygon | District-average rainfall | Survey of India / Census maps or another openly licensed source | Agent can inspect licences on approval |
| Station / taluk rain-gauge rainfall | Validating 2002–03 and choosing the rainfall series | KSNDMC; IMD station data | **Owner** request |
| ~~IMD gridded maximum/minimum temperature~~ | Heat features | IMD Pune | ✅ **Done** 2026-12-14 |
| Officially declared drought taluks by year | Checking SPI thresholds | Karnataka Revenue Dept / KSNDMC Government Orders | **Owner** request (not retrievable automatically) |
| Verified crop requirements (soil, climate, season) | Suitability rules | UAS Raichur crop-cultivation guides; ICAR crop sheets | Owner provides, or agent fetches on approval; each value with a page reference |
| Taluk crop area / sowing calendar | Suitability sanity check, crop calendar | District statistics handbooks; UAS Raichur guides | Agent, on approval |
| NDVI/EVI time series | Vegetation | NASA AppEEARS (Earthdata); Copernicus Sentinel-2 | **Owner** account |
| Field boundaries, farm yields | Field-level ML | The app itself (Phase 4 schema, needs approval) | Later |

## 6. Evaluation metrics and validation

- **Yield:**
  - **Rolling-origin validation:** train on years ≤ t, predict year t+1, never using future years.
  - Also leave-one-year-out (LOYO) as a check.
  - Metrics: RMSE, MAE, MAPE, and the **skill score vs. the trend-only baseline** (must be > 0).
  - Coverage of the 80 % prediction interval (target 75–85 %).
  - Report per crop; drop any crop that fails.
- **SPI:**
  - Baseline mean about 0 and standard deviation about 1.
  - Gamma-fit check (Kolmogorov–Smirnov, KS) per month.
  - Sensitivity to the choice of rainfall series (Sindhanur cell vs. 3×3 average).
  - Hit rate and false-alarm rate against declared drought years, once obtained.
- **Suitability:**
  - Agronomist review of the rules.
  - Sanity check: the main crops actually grown in Sindhanur should score "suitable" under typical conditions.
- **Vegetation:** consistency of the anomaly with known dry years. Never reported as a diagnosis.

## 7. Risks and limitations

- **Ecological fallacy:** district yield trends do not describe individual Sindhanur farms.
- **Irrigation dominates:** paddy yields depend on canal releases, which we don't have.
- **Small samples:**
  - Risk of a spurious weather-yield fit.
  - Mitigated by few features, regularisation and the rule that the model must beat the trend baseline, or nothing is shown.
- **Rainfall-series uncertainty:** the 2002–03 values at the Sindhanur cell are suspect, and ERA5 and NASA POWER read 6–13 % wetter than IMD.
- **Modelled soil:** SoilGrids values are far less reliable than a Soil Health Card test.
- **Boundary changes:** Koppal split in 1997; taluk reorganisation around 2017–18.
- **Licences:** Open-Meteo's free API is non-commercial only; IMD has no explicit redistribution licence, so data stays local.

## 8. Recommended implementation order (each step needs approval)

1. ✅ **Rainfall-series decision and `spi.py` extension** (done 2026-12-14): Sindhanur cell primary, 3×3 average as companion, 2002–03 flagged, quality gates, 15 unit tests. **Still open:** validation against official orders or station data.
2. **SPI drought index** (statistical): backend endpoint, labelled **ESTIMATE**, with category and plain-language explanation.
3. **Rule-based crop suitability:**
   - ✅ Engine, tests and **district sowing-window guidance** done (cited, labelled district-level).
   - **Still blocked:** numeric soil and climate thresholds, fertiliser doses and durations. These need the UAS Raichur Package of Practices.
   - Then connect to the app's soil inputs (`lib/soil.js`, `data/crops.js`), keeping the labels "Rule-based guidance" and "Raichur district".
4. **District yield study:** only after the owner supplies the data. Inspect it first; then trend baseline → ridge regression; rolling-origin validation. **Integrate only crops that pass**, labelled "Raichur district estimate".
5. **Vegetation anomaly:** after an NDVI source and field boundaries exist.
6. **Field-level ML:** only once enough farm-season records have been collected through the app.
