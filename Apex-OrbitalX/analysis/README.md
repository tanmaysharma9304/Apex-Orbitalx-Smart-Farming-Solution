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
| `tests/test_analysis.py` | `python analysis/tests/test_analysis.py -v` |

Raw and derived data are git-ignored. See `docs/DATASET_INSPECTION.md` and `docs/ML_FEASIBILITY_REPORT.md`.
