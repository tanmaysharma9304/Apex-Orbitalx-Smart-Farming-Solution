# Phase 4 progress: ML model development

_Last updated: 2026-12-15. Crop scope: Paddy (Rice) Kharif, Wheat Rabi, Sugarcane. Earlier work: `PHASE3_PROGRESS.md`._

## Status

| Step | Status |
|---|---|
| 1. Read the project documentation | ✅ Done |
| 2. Dataset feasibility audit | ✅ Done |
| 3. Exploratory analysis | ✅ Done for Paddy and Wheat. Sugarcane has no data |
| 4. Model development plan | ✅ Written, waiting for owner review |
| 5. Readiness decision | ✅ **No crop is ready for training** |
| 6. Neighbouring districts: availability and quality | ✅ Done, report §9. Promising for Paddy only |
| 7. District rainfall and temperature, 1991–2025 | ✅ Done, report §9.10. Covers all 98 Paddy district years |
| 8. Canal releases: search and quality | ✅ Done, report §9.11. Official daily data from 2006; only 5 training years are complete |
| 9. Model training | ⛔ Not started. Needs more real data and owner approval |

## Result

| Crop | Real observations | Classification |
|---|---|---|
| Paddy (Rice) Kharif | 9 district years | INSUFFICIENT DATA |
| Wheat Rabi | 8 district years, 25–416 ha | INSUFFICIENT DATA (also data quality issues) |
| Sugarcane | 0 | INSUFFICIENT DATA |

These are the project's Raichur files. Neighbouring districts add 89 unflagged Paddy district years from up to 26 years. **Rainfall and temperature are ready for all of them. Canal releases are complete for only 10 seasons between 2006 and 2022.**

Details, features, models and validation plan: `PHASE4_FEASIBILITY_REPORT.md`.

## What was added

- `analysis/phase4_audit.py`: audit and descriptive statistics. Standard library only; it fits no model and only reads raw files.
- `analysis/tests/test_phase4_audit.py`: 15 tests.
- `analysis/neighbour_audit.py` and `analysis/tests/test_neighbour_audit.py` (13 tests): quality of neighbouring-district yields. Fits no model.
- `analysis/district_weather.py` and `analysis/tests/test_district_weather.py` (11 tests): district weather from IMD. Reads no yields, fits no model.
- `analysis/reservoir_audit.py` and `analysis/tests/test_reservoir_audit.py` (10 tests): quality of the canal data. Reads no yields, fits no model.
- `data/raw/reservoirs/` (git-ignored): daily data of three dams and its source.
- `data/raw/imd-district-window/`, `data/raw/district-boundaries/` and `data/derived/weather/districts/` (all git-ignored).
- `data/raw/neighbour-districts/` (git-ignored): the downloaded rows and their source. The baseline and the trainer do not read this folder.
- `docs/PHASE4_FEASIBILITY_REPORT.md` and this file; lines in `analysis/README.md`.
- Nothing was changed in the frontend, backend, authentication, database, datasets or training code.

## Owner decisions (2026-12-15)

1. Do **not** request the 17 older Raichur paddy years now. Use the 9 valid years. No invented or filled-in labels.
2. Neighbouring Karnataka districts **may be investigated**. Keep each district's identity, test across districts and years, and make no Sindhanur accuracy claim.
3. District weather **may be extracted**. No training yet.
4. Canal-release records **may be searched**. No training yet.

## Open decisions

1. **Save the Tungabhadra Board 2020-21 annual report by browser** (report §9.11)? Recommended. Its site does not allow scripts.
2. **Keep Wheat as an average and Sugarcane unavailable?** Recommended.
3. Use the Raichur rows already in the open portal (older paddy years; 2023-24 and 2024-25)? Not used now.

## Next steps, in order

1. Owner: the Board's annual report. Then check its Left Bank Canal table against the daily data.
2. Ask DES about the paddy area jump in 2018-19, the meaning of "Rice" and reuse permission.
3. Make the code changes in report §10, with tests.
4. Only after approval: test one simple paddy model with Raichur held out (report §9.8).
