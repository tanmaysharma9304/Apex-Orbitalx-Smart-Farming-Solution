"""
Live weather for Sindhanur Taluk, fetched from Open-Meteo by the BACKEND.

Phase 3, Step 1: the React app no longer calls Open-Meteo directly. It calls
GET /api/weather/forecast, which uses this module.

Why a backend proxy:
  * one place to validate the upstream data (bad values become null, never
    "fixed" with made-up numbers),
  * a server-side cache, so many farmers opening the dashboard cause one
    upstream request per 30 minutes instead of one each,
  * timeouts and clear errors, and room to add other sources later.

Location is fixed (Sindhanur only). Nothing in a request can change it.
"""

from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timezone

import httpx
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from config import (
    SERVICE_DISTRICT,
    SERVICE_LATITUDE,
    SERVICE_LONGITUDE,
    SERVICE_STATE,
    SERVICE_TALUK,
    SERVICE_TIMEZONE,
)

logger = logging.getLogger("apex.weather")

SOURCE = "Open-Meteo"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
FORECAST_DAYS = 16
CACHE_TTL_SECONDS = 30 * 60        # Open-Meteo models update about hourly
STALE_MAX_SECONDS = 6 * 60 * 60    # serve an older copy (marked stale) if upstream is down
TIMEOUT = httpx.Timeout(10.0, connect=5.0)
MAX_GRID_OFFSET_DEG = 0.25         # upstream grid point must be near Sindhanur

DAILY_FIELDS = (
    "weather_code",
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_sum",
    "precipitation_probability_max",
    "wind_speed_10m_max",
)
CURRENT_FIELDS = ("temperature_2m", "relative_humidity_2m", "wind_speed_10m", "weather_code")

# Physically plausible ranges. A value outside becomes null instead of being shown.
RANGES = {
    "weather_code": (0, 99),
    "temperature_2m": (-10, 60),
    "temperature_2m_max": (-10, 60),
    "temperature_2m_min": (-10, 60),
    "precipitation_sum": (0, 1000),
    "precipitation_probability_max": (0, 100),
    "relative_humidity_2m": (0, 100),
    "wind_speed_10m": (0, 300),
    "wind_speed_10m_max": (0, 300),
}


# ---------- Response models (JSON keys are camelCase for the React app) ----------

class _Camel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, serialize_by_alias=True)


class Location(_Camel):
    taluk: str
    district: str
    state: str
    latitude: float
    longitude: float
    timezone: str


class CurrentWeather(_Camel):
    temp: float | None
    humidity: float | None
    wind: float | None
    code: int | None


class ForecastDay(_Camel):
    date: str                    # YYYY-MM-DD in Asia/Kolkata
    code: int | None
    t_max: float | None
    t_min: float | None
    rain: float | None
    rain_chance: float | None
    wind_max: float | None


class Forecast(_Camel):
    source: str
    location: Location
    fetched_at: datetime         # when the backend got it from Open-Meteo (UTC)
    stale: bool                  # True = upstream failed, this is an older cached copy
    current: CurrentWeather
    days: list[ForecastDay]


class WeatherUnavailable(Exception):
    """Upstream failed and no usable cached copy exists."""


# ---------- Parsing / validation ----------

def _clean(field: str, value):
    """Number inside the plausible range, else None (logged)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    lo, hi = RANGES[field]
    if not lo <= value <= hi:
        logger.warning("Dropping out-of-range %s=%r from Open-Meteo", field, value)
        return None
    return value


def _as_int(value):
    return int(value) if value is not None else None


def parse_forecast(payload: dict, fetched_at: datetime) -> Forecast:
    """Validate Open-Meteo JSON and convert it. Raises ValueError if unusable."""
    if not isinstance(payload, dict):
        raise ValueError("response is not a JSON object")

    lat, lon = payload.get("latitude"), payload.get("longitude")
    if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)):
        raise ValueError("response has no coordinates")
    if abs(lat - SERVICE_LATITUDE) > MAX_GRID_OFFSET_DEG or abs(lon - SERVICE_LONGITUDE) > MAX_GRID_OFFSET_DEG:
        raise ValueError(f"response is for another place ({lat}, {lon})")

    daily = payload.get("daily")
    if not isinstance(daily, dict) or not isinstance(daily.get("time"), list) or not daily["time"]:
        raise ValueError("response has no daily data")
    dates = daily["time"]
    if len(dates) > FORECAST_DAYS + 1:
        raise ValueError("response has too many days")
    for field in DAILY_FIELDS:
        column = daily.get(field)
        if column is not None and (not isinstance(column, list) or len(column) != len(dates)):
            raise ValueError(f"daily.{field} has the wrong length")
    for d in dates:
        if not isinstance(d, str):
            raise ValueError("daily.time has a non-date value")
        datetime.strptime(d, "%Y-%m-%d")  # ValueError if malformed

    def col(field, i):
        column = daily.get(field)
        return _clean(field, column[i]) if column is not None else None

    days = [
        ForecastDay(
            date=d,
            code=_as_int(col("weather_code", i)),
            t_max=col("temperature_2m_max", i),
            t_min=col("temperature_2m_min", i),
            rain=col("precipitation_sum", i),
            rain_chance=col("precipitation_probability_max", i),
            wind_max=col("wind_speed_10m_max", i),
        )
        for i, d in enumerate(dates)
    ]
    cur = payload.get("current") if isinstance(payload.get("current"), dict) else {}
    return Forecast(
        source=SOURCE,
        location=Location(
            taluk=SERVICE_TALUK, district=SERVICE_DISTRICT, state=SERVICE_STATE,
            latitude=SERVICE_LATITUDE, longitude=SERVICE_LONGITUDE, timezone=SERVICE_TIMEZONE,
        ),
        fetched_at=fetched_at,
        stale=False,
        current=CurrentWeather(
            temp=_clean("temperature_2m", cur.get("temperature_2m")),
            humidity=_clean("relative_humidity_2m", cur.get("relative_humidity_2m")),
            wind=_clean("wind_speed_10m", cur.get("wind_speed_10m")),
            code=_as_int(_clean("weather_code", cur.get("weather_code"))),
        ),
        days=days,
    )


# ---------- Service with cache ----------

class WeatherService:
    """Fetches and caches the Sindhanur forecast. Thread-safe (FastAPI runs
    sync endpoints in a thread pool); the lock also makes concurrent requests
    on a cold cache share one upstream call."""

    def __init__(self, transport: httpx.BaseTransport | None = None, clock=time.monotonic):
        self._transport = transport      # tests inject httpx.MockTransport
        self._clock = clock
        self._lock = threading.Lock()
        self._cached: Forecast | None = None
        self._cached_at: float | None = None

    def _params(self) -> dict:
        return {
            "latitude": SERVICE_LATITUDE,
            "longitude": SERVICE_LONGITUDE,
            "daily": ",".join(DAILY_FIELDS),
            "current": ",".join(CURRENT_FIELDS),
            "timezone": SERVICE_TIMEZONE,
            "forecast_days": FORECAST_DAYS,
        }

    def _fetch(self) -> Forecast:
        with httpx.Client(timeout=TIMEOUT, transport=self._transport) as client:
            response = client.get(FORECAST_URL, params=self._params())
        if response.status_code != 200:
            raise WeatherUnavailable(f"Open-Meteo returned HTTP {response.status_code}")
        try:
            payload = response.json()
        except ValueError as exc:
            raise WeatherUnavailable("Open-Meteo returned invalid JSON") from exc
        try:
            return parse_forecast(payload, datetime.now(timezone.utc))
        except ValueError as exc:
            raise WeatherUnavailable(f"Open-Meteo data failed validation: {exc}") from exc

    def get_forecast(self) -> Forecast:
        with self._lock:
            now = self._clock()
            age = None if self._cached_at is None else now - self._cached_at
            if self._cached is not None and age < CACHE_TTL_SECONDS:
                return self._cached
            try:
                forecast = self._fetch()
            except (httpx.HTTPError, WeatherUnavailable) as exc:
                logger.warning("Weather fetch failed: %s", exc)
                if self._cached is not None and age < STALE_MAX_SECONDS:
                    return self._cached.model_copy(update={"stale": True})
                raise WeatherUnavailable("Live weather is unavailable right now.") from exc
            self._cached, self._cached_at = forecast, now
            return forecast


weather_service = WeatherService()
