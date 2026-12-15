"""
Usual soil around Sindhanur (ISRIC SoilGrids 2.0) — read-only service for the API.

The numbers are COMPUTER-MODELLED estimates at 3 rural points near Sindhanur.
They are not soil tests and say nothing certain about one farmer's field, so
nothing here is rated Good/Poor and no fertiliser advice is made from them.
The original downloaded files are only read, never changed.

Left out on purpose:
- nitrogen: SoilGrids gives TOTAL nitrogen, but Soil Health Card ratings use
  AVAILABLE nitrogen, so the two must not be compared
- organic carbon: looks overestimated here (docs/DATASET_INSPECTION.md, 2.4)
- phosphorus and potassium: not in the data at all
"""

from __future__ import annotations

import json
import logging
import math
import threading
from pathlib import Path

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from config import BACKEND_DIR, SERVICE_DISTRICT, SERVICE_STATE, SERVICE_TALUK

logger = logging.getLogger("apex.soil")

DATA_DIR = BACKEND_DIR.parent / "data" / "raw" / "soilgrids"
# The town point (sindhanur_point.json) is all null: built-up land is not mapped.
POINT_FILES = ("point_15.72_76.7.json", "point_15.82_76.82.json", "point_15.7_76.82.json")
DEPTH = "0-5cm"
# SoilGrids name -> (our name, lowest and highest believable value)
PROPERTIES = {"phh2o": ("ph", 3, 11), "clay": ("clay", 0, 100), "sand": ("sand", 0, 100), "silt": ("silt", 0, 100)}
UNAVAILABLE = "The area soil estimate is not available right now."


class SoilDataUnavailable(Exception):
    """The SoilGrids files are missing or failed validation."""


class _Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True)


class SoilEstimate(_Camel):
    mean: float          # average of the points
    likely_low: float    # lowest 5 % value of any point
    likely_high: float   # highest 95 % value of any point


class AreaSoil(_Camel):
    kind: str            # always "area-estimate"
    field_tested: bool   # always false
    taluk: str
    district: str
    state: str
    points: int
    depth: str
    ph: SoilEstimate
    clay: SoilEstimate   # %
    sand: SoilEstimate   # %
    silt: SoilEstimate   # %
    texture: str | None  # USDA name, or null when it is not one of the two we check
    source: str
    licence: str


def texture_name(clay: float, sand: float, silt: float) -> str | None:
    """USDA texture triangle, only the two classes that matter for this area."""
    if clay >= 40 and sand <= 45 and silt < 40:
        return "Clay"
    if 27 <= clay < 40 and 20 < sand <= 45:
        return "Clay loam"
    return None


def _read_point(path: Path) -> dict[str, tuple[float, float, float]]:
    """{property: (mean, 5 %, 95 %)} of the top layer, in normal units."""
    layers = {layer["name"]: layer for layer in json.loads(path.read_text(encoding="utf-8"))["properties"]["layers"]}
    out = {}
    for code, (name, low, high) in PROPERTIES.items():
        layer = layers[code]
        factor = layer["unit_measure"]["d_factor"]
        values = next(d["values"] for d in layer["depths"] if d["label"] == DEPTH)
        mean, q05, q95 = (values[k] / factor for k in ("mean", "Q0.05", "Q0.95"))
        if not all(math.isfinite(v) for v in (mean, q05, q95)) or not low <= q05 <= mean <= q95 <= high:
            raise SoilDataUnavailable(f"implausible {code} in {path.name}")
        out[name] = (mean, q05, q95)
    if not 95 <= sum(out[n][0] for n in ("clay", "sand", "silt")) <= 105:
        raise SoilDataUnavailable(f"clay, sand and silt do not add up to 100 % in {path.name}")
    return out


def load_area_soil(data_dir: Path) -> AreaSoil:
    points = [_read_point(data_dir / name) for name in POINT_FILES]

    def estimate(name: str) -> SoilEstimate:
        rows = [p[name] for p in points]
        return SoilEstimate(mean=round(sum(r[0] for r in rows) / len(rows), 1),
                            likely_low=round(min(r[1] for r in rows), 1), likely_high=round(max(r[2] for r in rows), 1))

    ph, clay, sand, silt = (estimate(n) for n in ("ph", "clay", "sand", "silt"))
    return AreaSoil(
        kind="area-estimate", field_tested=False,
        taluk=SERVICE_TALUK, district=SERVICE_DISTRICT, state=SERVICE_STATE,
        points=len(points), depth="0–5 cm", ph=ph, clay=clay, sand=sand, silt=silt,
        texture=texture_name(clay.mean, sand.mean, silt.mean),
        source="ISRIC SoilGrids 2.0", licence="CC BY 4.0",
    )


class AreaSoilService:
    """Reads the files once; reads them again only when they change."""

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = Path(data_dir)
        self._lock = threading.Lock()
        self._key = None
        self._value: AreaSoil | None = None

    def get(self) -> AreaSoil:
        with self._lock:
            try:
                stats = [(self.data_dir / name).stat() for name in POINT_FILES]
                key = tuple((s.st_mtime_ns, s.st_size) for s in stats)
                if self._value is None or key != self._key:
                    self._value = load_area_soil(self.data_dir)
                    self._key = key
                return self._value
            # Missing files, or JSON that is broken or has an unexpected shape.
            except (SoilDataUnavailable, OSError, ValueError, TypeError, KeyError,
                    AttributeError, StopIteration, ZeroDivisionError) as exc:
                logger.error("SoilGrids files could not be used: %s",
                             exc if isinstance(exc, SoilDataUnavailable) else type(exc).__name__)
                self._key, self._value = None, None
                raise SoilDataUnavailable(UNAVAILABLE) from exc


area_soil_service = AreaSoilService()
