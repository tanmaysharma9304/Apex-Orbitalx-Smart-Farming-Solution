"""
Provisional SPI drought index for Sindhanur Taluk — read-only service for the API.

Phase 3, Step 5. The SPI is COMPUTED OFFLINE by analysis/run_spi_pipeline.py
(statistical index, not machine learning) into data/derived/. This module only
reads, validates and serves those results; no calculation happens per request,
and no internal file path or raw file is ever sent to the client.

Status: PROVISIONAL / EXPERIMENTAL — NOT VALIDATED FOR FARMER WARNINGS.
Historical index only: nothing here forecasts future drought.
"""

from __future__ import annotations

import csv
import json
import logging
import math
import threading
from pathlib import Path

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from config import BACKEND_DIR, SERVICE_DISTRICT, SERVICE_STATE, SERVICE_TALUK

logger = logging.getLogger("apex.drought")

DATA_DIR = BACKEND_DIR.parent / "data" / "derived"
CSV_NAME = "spi_sindhanur_PROVISIONAL.csv"
META_NAME = "spi_sindhanur_PROVISIONAL_meta.json"

STATUS_LABEL = "PROVISIONAL / EXPERIMENTAL — NOT VALIDATED FOR FARMER WARNINGS"
METHOD_KIND = "Statistical index (Standardized Precipitation Index) — not a machine-learning prediction and not a forecast"
SCALES = (1, 3, 6)
CATEGORIES = {"", "extremely wet", "very wet", "moderately wet", "near normal",
              "moderate drought", "severe drought", "extreme drought"}
AGREEMENT = {"agree", "UNCERTAIN (series disagree)", "n/a"}
SPI_LIMIT = 5.0  # the pipeline clips probabilities, so |SPI| <= ~4.75
UNAVAILABLE = "The drought index is not available right now."

REQUIRED_COLUMNS = ["year", "month", "status", "rain_1m_mm"] + [
    c for k in SCALES for c in (f"spi_{k}", f"category_{k}", f"companion_3x3_spi_{k}", f"agreement_{k}")
] + ["quality_notes"]


class DroughtDataUnavailable(Exception):
    """The derived SPI files are missing or failed validation."""


# ---------- response models (camelCase JSON) ----------

class _Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True)


class DroughtLocation(_Camel):
    taluk: str
    district: str
    state: str


class DroughtDataset(_Camel):
    name: str
    source: str
    citation: str
    primary_series: str
    companion_series: str
    baseline: str


class DroughtCoverage(_Camel):
    first_month: str
    last_month: str
    last_observation_date: str | None
    complete_months: int
    incomplete_months: int


class FlaggedYear(_Camel):
    year: int
    reason: str


class SpiMonth(_Camel):
    month: str                      # "YYYY-MM"
    rain_mm: float | None           # monthly total, primary series (original observations summed)
    spi1: float | None
    spi3: float | None
    spi6: float | None
    category1: str
    category3: str
    category6: str
    companion1: float | None        # 3x3 comparison series (sensitivity only, not "more accurate")
    companion3: float | None
    companion6: float | None
    agreement1: str
    agreement3: str
    agreement6: str
    suspect: bool                   # window touches a flagged (suspect) year
    notes: str


class DroughtIndex(_Camel):
    status: str
    method: str
    validated: bool
    for_farmer_warnings: bool
    location: DroughtLocation
    dataset: DroughtDataset
    coverage: DroughtCoverage
    months_with_values: dict[str, list[int]]
    flagged_years: list[FlaggedYear]
    warnings: list[str]
    series: list[SpiMonth]


# ---------- parsing / validation ----------

def _spi(text: str, where: str) -> float | None:
    text = (text or "").strip()
    if not text:
        return None
    try:
        v = float(text)
    except ValueError as exc:
        raise DroughtDataUnavailable(f"non-numeric SPI at {where}") from exc
    if not math.isfinite(v) or abs(v) > SPI_LIMIT:
        raise DroughtDataUnavailable(f"implausible SPI {v} at {where}")
    return v


def _rain(text: str, where: str) -> float | None:
    text = (text or "").strip()
    if not text:
        return None
    try:
        v = float(text)
    except ValueError as exc:
        raise DroughtDataUnavailable(f"non-numeric rain at {where}") from exc
    if not math.isfinite(v) or v < 0 or v > 5000:
        raise DroughtDataUnavailable(f"implausible monthly rain {v} at {where}")
    return v


def parse_files(csv_path: Path, meta_path: Path) -> DroughtIndex:
    """Validate the pipeline outputs and build the API model. Raises DroughtDataUnavailable."""
    try:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        with csv_path.open(newline="", encoding="utf-8") as fh:
            reader = csv.DictReader(fh)
            if reader.fieldnames != REQUIRED_COLUMNS:
                raise DroughtDataUnavailable("unexpected SPI columns")
            rows = list(reader)
    except (OSError, ValueError) as exc:
        raise DroughtDataUnavailable(f"cannot read SPI files: {type(exc).__name__}") from exc

    if not str(meta.get("status", "")).startswith("PROVISIONAL"):
        raise DroughtDataUnavailable("SPI metadata is not marked PROVISIONAL")
    if not rows:
        raise DroughtDataUnavailable("SPI file is empty")

    series: list[SpiMonth] = []
    seen = set()
    for r in rows:
        try:
            y, m = int(r["year"]), int(r["month"])
        except ValueError as exc:
            raise DroughtDataUnavailable("bad year/month") from exc
        where = f"{y}-{m:02d}"
        if not (1900 <= y <= 2100 and 1 <= m <= 12) or where in seen:
            raise DroughtDataUnavailable(f"bad or duplicate month {where}")
        seen.add(where)
        if r["status"] != "PROVISIONAL/EXPERIMENTAL":
            raise DroughtDataUnavailable(f"row {where} not labelled PROVISIONAL/EXPERIMENTAL")
        for k in SCALES:
            if r[f"category_{k}"] not in CATEGORIES or r[f"agreement_{k}"] not in AGREEMENT:
                raise DroughtDataUnavailable(f"unknown category/agreement at {where}")
        series.append(SpiMonth(
            month=where, rain_mm=_rain(r["rain_1m_mm"], where),
            spi1=_spi(r["spi_1"], where), spi3=_spi(r["spi_3"], where), spi6=_spi(r["spi_6"], where),
            category1=r["category_1"], category3=r["category_3"], category6=r["category_6"],
            companion1=_spi(r["companion_3x3_spi_1"], where), companion3=_spi(r["companion_3x3_spi_3"], where),
            companion6=_spi(r["companion_3x3_spi_6"], where),
            agreement1=r["agreement_1"], agreement3=r["agreement_3"], agreement6=r["agreement_6"],
            suspect="suspect year" in r["quality_notes"], notes=r["quality_notes"][:300],
        ))
    if [s.month for s in series] != sorted(s.month for s in series):
        raise DroughtDataUnavailable("months not in order")

    cov = meta.get("coverage", {})
    flags = [FlaggedYear(year=int(y), reason=str(why)[:200]) for y, why in sorted(meta.get("flags", {}).items())]
    gates = meta.get("months_passing_gates_primary", {})
    agreement = meta.get("agreement_with_companion", {})
    warnings = [
        "Not validated against official drought declarations or independent rain-gauge records.",
        "Rainfall-only index (meteorological drought). It does not include canal water, soil moisture or temperature.",
        "Historical index only. It is not a forecast and must not be used for farm decisions or alerts.",
    ]
    for y in flags:
        warnings.append(f"{y.year}: suspicious rainfall at the Sindhanur grid cell. Values are kept unchanged and flagged.")
    for k in SCALES:
        a = agreement.get(f"spi_{k}", {})
        if a.get("values"):
            warnings.append(f"SPI-{k}: {a['uncertain']} of {a['values']} months fall in a different category "
                            f"with the 3x3 comparison series (marked uncertain).")
    if "spi_1" in gates and len(gates["spi_1"]) < 12:
        warnings.append("SPI-1 is not calculated for dry-season months with too many zero-rain years.")

    return DroughtIndex(
        status=STATUS_LABEL, method=METHOD_KIND, validated=False, for_farmer_warnings=False,
        location=DroughtLocation(taluk=SERVICE_TALUK, district=SERVICE_DISTRICT, state=SERVICE_STATE),
        dataset=DroughtDataset(
            name="IMD gridded daily rainfall, 0.25° (rain-gauge based)",
            source="India Meteorological Department, Pune",
            citation="Pai et al. (2014), Mausam 65(1)",
            primary_series="Grid cell containing Sindhanur (15.75° N, 76.75° E), original values",
            companion_series="Average of the 3x3 surrounding cells (comparison only)",
            baseline="1991–2020",
        ),
        coverage=DroughtCoverage(
            first_month=str(cov.get("first_month") or series[0].month),
            last_month=str(cov.get("last_month") or series[-1].month),
            last_observation_date=cov.get("last_observation_date"),
            complete_months=int(cov.get("complete_months", len(series))),
            incomplete_months=len(cov.get("incomplete_months_primary", [])),
        ),
        months_with_values={f"spi{k}": [int(x) for x in gates.get(f"spi_{k}", [])] for k in SCALES},
        flagged_years=flags,
        warnings=warnings,
        series=series,
    )


class DroughtIndexService:
    """Serves the validated SPI results; reloads only when the files change."""

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = Path(data_dir)
        self._lock = threading.Lock()
        self._key = None
        self._value: DroughtIndex | None = None

    def get(self) -> DroughtIndex:
        csv_path, meta_path = self.data_dir / CSV_NAME, self.data_dir / META_NAME
        try:
            key = tuple((p.stat().st_mtime_ns, p.stat().st_size) for p in (csv_path, meta_path))
        except OSError as exc:
            logger.warning("SPI files not found (run analysis/run_spi_pipeline.py)")
            raise DroughtDataUnavailable(UNAVAILABLE) from exc
        with self._lock:
            if self._key != key or self._value is None:
                try:
                    self._value = parse_files(csv_path, meta_path)
                # ValueError also covers pydantic ValidationError; the others catch
                # malformed metadata (wrong JSON types, missing keys).
                except (DroughtDataUnavailable, ValueError, TypeError, KeyError, AttributeError) as exc:
                    logger.error("SPI files failed validation: %s", type(exc).__name__ if not isinstance(exc, DroughtDataUnavailable) else exc)
                    self._key, self._value = None, None
                    raise DroughtDataUnavailable(UNAVAILABLE) from exc
                self._key = key
            return self._value


drought_service = DroughtIndexService()
