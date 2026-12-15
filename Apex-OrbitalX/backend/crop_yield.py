"""
Historical-average yield baseline for the farmer dashboard: read-only service.

The statistics are COMPUTED OFFLINE by analysis/yield_baseline.py --write (plain
averages of past Raichur DISTRICT yields) into data/derived/. This module reads
and checks them, keeps only the crops in scope, and multiplies a yield by the
farmer's land area. It is not machine learning, not a forecast, and applies no
weather adjustment. Nothing is imputed: a crop without records is "unavailable".

No internal path and no out-of-scope crop is ever sent to the client.
Source terms and attribution: docs/YIELD_BASELINE.md section 8.
"""

from __future__ import annotations

import json
import logging
import math
import re
import threading
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from config import BACKEND_DIR, SERVICE_DISTRICT, SERVICE_STATE

logger = logging.getLogger("apex.crop_yield")

DATA_FILE = BACKEND_DIR.parent / "data" / "derived" / "yield" / "baseline" / "historical_yield_baseline.json"

LABEL = "Raichur district historical proxy — not Sindhanur-specific"
METHOD = ("Historical average of past district yields. Not a machine-learning prediction and not a forecast. "
          "No weather adjustment.")
UNAVAILABLE = "The historical yield data is not available right now."

# (id, name shown to farmers, exact crop name in the dataset). The complete farmer-facing scope.
CROPS = (
    ("paddy", "Rice (Paddy)", "Rice"),
    ("wheat", "Wheat", "Wheat"),
    ("sugarcane", "Sugarcane", "Sugarcane"),
)
YIELD_UNIT, PRODUCTION_UNIT = "tonnes/hectare", "tonnes"
HECTARES_PER = {"hectares": 1.0, "acres": 0.404685642}     # same factor as analysis/yield_baseline.py
MAX_AREA = 10_000
MIN_YEARS_FOR_ESTIMATE = 3      # same limit as analysis/yield_baseline.py
FEW_YEARS = 10
SMALL_AREA_HA = 1000.0          # median district area of the crop; same limit as analysis/yield_baseline.py
MAX_YIELD = 200.0               # t/ha; sugarcane is near 100. Catches unit mistakes only

# Fixed sentences (no numbers inside), so the frontend can translate them.
NOTE_RANGE = "The range shows what happened in past years. A future year can fall outside it."
NOTE_FEW = "There are fewer than 10 years of records, so the average itself is uncertain."
NOTE_SMALL = ("Very little of this crop is grown in the district (usually less than 1,000 hectares), so a few farms can change "
              "the average a lot. Use these figures with extra care.")
NOTE_FARM = ("Your farm can give more or less than the district average because of irrigation, soil, variety, weather, pests "
             "and farm management. This estimate does not include any of these.")
NOTE_RICE = ("The source calls this crop Rice and does not say whether it means milled rice or paddy. Official figures are "
             "normally milled rice, which weighs less than harvested paddy. No conversion is applied.")


class YieldDataUnavailable(Exception):
    """The derived baseline file is missing or failed validation."""


# ---------- response models (camelCase JSON) ----------

class _Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True)


class YieldStatistics(_Camel):
    mean: float
    median: float
    min: float
    max: float
    std_dev: float


class ProductionEstimate(_Camel):
    at_mean: float
    at_median: float
    at_min: float
    at_max: float


class SeasonBaseline(_Camel):
    season: str
    observations: int               # valid historical years
    first_year: str                 # agricultural year, "2014-15"
    last_year: str
    years: list[str]                # every year used, so gaps are visible
    years_without_data: list[str]   # listed, never filled in
    statistics: YieldStatistics | None      # None when there are too few years
    production: ProductionEstimate | None   # None when no area was given, or too few years
    notes: list[str]


class CropBaseline(_Camel):
    id: str
    name: str
    dataset_crop: str
    available: bool
    seasons: list[SeasonBaseline]


class YieldSource(_Camel):
    name: str
    attribution: str
    reuse_permission: str


class LandArea(_Camel):
    value: float
    unit: Literal["acres", "hectares"]
    hectares: float


class YieldBaseline(_Camel):
    label: str
    method: str
    district: str
    state: str
    yield_unit: str
    production_unit: str
    min_years_for_estimate: int
    area: LandArea | None
    crops: list[CropBaseline]
    source: YieldSource


SOURCE = YieldSource(
    name="Raichur district crop production statistics",
    attribution="Directorate of Economics and Statistics, Ministry of Agriculture and Farmers Welfare, Government of India",
    reuse_permission="Permission for public reuse has not been confirmed.",
)


# ---------- parsing / validation ----------

def _number(v) -> float:
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not 0 <= v <= MAX_YIELD:
        raise YieldDataUnavailable("implausible yield statistic")
    return float(v)


def _area(v) -> float:
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v <= 0:
        raise YieldDataUnavailable("implausible crop area")
    return float(v)


def _years(v) -> list[str]:
    if not isinstance(v, list) or any(not isinstance(y, str) or not re.fullmatch(r"\d{4}-\d{2}", y) for y in v) \
            or v != sorted(set(v)):
        raise YieldDataUnavailable("bad list of years")
    return v


def _season(s: dict, dataset_crop: str) -> SeasonBaseline | None:
    """One crop x season, or None when it has no valid year."""
    if s["yield_unit"] != YIELD_UNIT or s["production_unit"] != PRODUCTION_UNIT:
        raise YieldDataUnavailable("unexpected units")      # never relabel bales as tonnes
    used, n = _years(s["years_used"]), s["n_years"]
    if isinstance(n, bool) or n != len(used):
        raise YieldDataUnavailable("number of years does not match the list of years")
    if n == 0:
        return None
    statistics = None
    if n >= MIN_YEARS_FOR_ESTIMATE:
        statistics = YieldStatistics(**{k: _number(s[k]) for k in ("mean", "median", "min", "max", "std_dev")})
        if not (statistics.min <= statistics.mean <= statistics.max and statistics.min <= statistics.median <= statistics.max):
            raise YieldDataUnavailable("inconsistent statistics")
    notes = [NOTE_RANGE] if statistics else []
    if n < FEW_YEARS:
        notes.append(NOTE_FEW)
    if statistics and _area(s["median_area_ha"]) < SMALL_AREA_HA:
        notes.append(NOTE_SMALL)
    notes.append(NOTE_FARM)
    if dataset_crop == "Rice":
        notes.append(NOTE_RICE)
    return SeasonBaseline(season=str(s["season"]), observations=n, first_year=used[0], last_year=used[-1], years=used,
                          years_without_data=_years(s["years_without_data"]), statistics=statistics,
                          production=None, notes=notes)


def parse_file(path: Path) -> YieldBaseline:
    """Validate the offline result and keep only the crops in scope."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise YieldDataUnavailable(f"cannot read baseline file: {type(exc).__name__}") from exc
    if data["label"] != LABEL or any(s["label"] != LABEL for s in data["series"]):
        raise YieldDataUnavailable("file is not labelled as a district historical proxy")
    crops = []
    for crop_id, name, dataset_crop in CROPS:
        seasons = [b for s in data["series"] if s["crop"] == dataset_crop and (b := _season(s, dataset_crop))]
        if len({b.season for b in seasons}) != len(seasons):
            raise YieldDataUnavailable("a season is listed twice")
        crops.append(CropBaseline(id=crop_id, name=name, dataset_crop=dataset_crop, seasons=seasons,
                                  available=any(b.statistics for b in seasons)))
    return YieldBaseline(label=LABEL, method=METHOD, district=SERVICE_DISTRICT, state=SERVICE_STATE,
                         yield_unit=YIELD_UNIT, production_unit=PRODUCTION_UNIT,
                         min_years_for_estimate=MIN_YEARS_FOR_ESTIMATE, area=None, crops=crops, source=SOURCE)


def with_area(base: YieldBaseline, value: float, unit: str) -> YieldBaseline:
    """Copy of the baseline with production = hectares x historical yield."""
    hectares = value * HECTARES_PER[unit]
    out = base.model_copy(deep=True)
    out.area = LandArea(value=value, unit=unit, hectares=hectares)
    for crop in out.crops:
        for s in crop.seasons:
            if s.statistics:
                s.production = ProductionEstimate(
                    at_mean=hectares * s.statistics.mean, at_median=hectares * s.statistics.median,
                    at_min=hectares * s.statistics.min, at_max=hectares * s.statistics.max)
    return out


class YieldBaselineService:
    """Serves the validated baseline; reloads only when the file changes."""

    def __init__(self, path: Path = DATA_FILE):
        self.path = Path(path)
        self._lock = threading.Lock()
        self._key = None
        self._value: YieldBaseline | None = None

    def get(self, area: float | None = None, unit: str = "acres") -> YieldBaseline:
        base = self._load()
        return base if area is None else with_area(base, area, unit)

    def _load(self) -> YieldBaseline:
        try:
            st = self.path.stat()
        except OSError as exc:
            logger.warning("Yield baseline not found (run analysis/yield_baseline.py --write)")
            raise YieldDataUnavailable(UNAVAILABLE) from exc
        key = (st.st_mtime_ns, st.st_size)
        with self._lock:
            if self._key != key or self._value is None:
                try:
                    self._value = parse_file(self.path)
                except (YieldDataUnavailable, ValueError, TypeError, KeyError, AttributeError) as exc:
                    logger.error("Yield baseline failed validation: %s",
                                 exc if isinstance(exc, YieldDataUnavailable) else type(exc).__name__)
                    self._key, self._value = None, None
                    raise YieldDataUnavailable(UNAVAILABLE) from exc
                self._key = key
            return self._value


yield_baseline_service = YieldBaselineService()
