# analysis/ — dataset inspection & index scripts (Phase 3)

Standard-library Python only; not imported by the app. Run from `Apex-OrbitalX/` with the backend venv: `python -I <script> ...`.

| Script | Purpose |
|---|---|
| `fetch_samples.py <data/raw> soil` | SoilGrids point queries (modelled soil; provenance in `data/raw/MANIFEST.json`) |
| `fetch_samples.py <data/raw> modis <lat> <lon> <years>` | MODIS NDVI/EVI subsets (host unreachable from this network) |
| `imd_rainfall.py <data/raw> <y0> <y1> <keep>` | IMD 0.25° rainfall → verified, lossless Sindhanur 3×3 extract; SHA-256 per year |
| `imd_temperature.py <data/raw> <y0> <y1> <keep>` | IMD 1° Tmax/Tmin → separate folder, lossless 3×3 extract (not used by SPI) |
| `grid_compare.py <data/raw> <data/derived>` | Sindhanur cell vs neighbours; separate 3×3 comparison dataset |
| `spi.py <data/raw> <data/derived> [imd_centre imd_mean3x3 era5 power]` | Quality-gated SPI-1/3/6 with flags — PROVISIONAL |
| `run_spi_pipeline.py <data/raw> <data/derived>` | Step 4 pipeline: primary + 3x3 companion, McKee categories, UNCERTAIN marking, flags, checksummed metadata — PROVISIONAL/EXPERIMENTAL |
| `compare_series.py <data/derived>` | SPI agreement between rainfall series |
| `suitability.py [crop_requirements.csv]` | Rule-based suitability engine; rejects unsourced requirements (numeric table empty); `load_reference` + `sowing_options` use `crop_reference_raichur.csv` (Raichur district, cited) |
| `validate_yield_data.py [--yield-dir] [--out]` | Inspect incoming crop-yield CSVs read-only → `data/derived/yield/validation/` (stdlib). See `docs/YIELD_DATA_GUIDE.md` |
| `yield_data.py`, `yield_features.py` | Yield reading/validation and feature engineering modules (stdlib) |
| `train_yield_model.py [--pooled] [--features ...] [--test-years N]` | Raichur **district** yield: gate → chronological split → validation → test; RF/XGBoost/Ridge vs baselines. Needs numpy, scikit-learn, xgboost (system Python, not backend venv). Refuses synthetic input. Exit 3 = insufficient data |
| `import_bundle.py <folder or zip> [--apply]` | Copy the team's dataset bundle into `data/raw/`: refuses empty ZIPs, never overwrites, verifies SHA-256 (stdlib; dry run by default) |
| `bundle_data.py` | Read and check the bundle (crop, NDVI/EVI, NASA POWER, groundwater, canals) → `data/derived/team-bundle/` (stdlib) |
| `tests/test_dataset_bundle.py` | Bundle tests: real headers and, when present, the real files (read-only). No training |
| `yield_baseline.py [--crop --season --area --area-unit] [--write]` | Historical-average yields for Raichur **district** (plain arithmetic, **not ML**); production for a given land area. See `docs/YIELD_BASELINE.md` |
| `des_report.py` | Reads crop reports from the DES portal: HTML tables saved as `.xls` (stdlib). Refuses real Excel files and unknown units |
| `tests/test_des_report.py` | Report reader and Wheat Rabi tests (stdlib) |
| `phase4_audit.py [--write]` | Phase 4 feasibility audit and EDA for Paddy, Wheat and Sugarcane (stdlib; **fits no model**). See `docs/PHASE4_FEASIBILITY_REPORT.md` |
| `tests/test_phase4_audit.py` | Audit tests (stdlib) |
| `neighbour_audit.py [--write]` | Quality of crop yields in the districts around Raichur (stdlib; **fits no model**; not used by the app or the trainer) |
| `tests/test_neighbour_audit.py` | Neighbouring-district tests (stdlib) |
| `district_weather.py download\|build\|check` | IMD rainfall and temperature for Raichur and the neighbouring paddy districts (stdlib; reads no yields; not used by the app or the trainer) |
| `tests/test_district_weather.py` | District weather tests (stdlib) |
| `reservoir_audit.py [--write]` | Quality of daily canal withdrawals at Tungabhadra Dam (stdlib; reads no yields; not used by the app or the trainer) |
| `tests/test_reservoir_audit.py` | Canal data tests (stdlib) |
| `tests/test_yield_baseline.py` | Baseline tests (stdlib) |
| `tests/test_analysis.py` | `python analysis/tests/test_analysis.py -v` |
| `tests/test_yield_model.py` | Yield pipeline tests; synthetic fixtures in `tests/fixtures/yield/` and temp folders only |

Raw and derived data are git-ignored. See `docs/DATASET_INSPECTION.md` and `docs/ML_FEASIBILITY_REPORT.md`.
