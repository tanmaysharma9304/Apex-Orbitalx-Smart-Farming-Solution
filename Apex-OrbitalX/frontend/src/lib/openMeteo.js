// Live weather for Sindhanur. The data comes from Open-Meteo, but since
// Phase 3 the browser never calls Open-Meteo itself: it asks our FastAPI
// backend (GET /api/weather/forecast), which fetches, validates and caches it.
// The backend already returns the shape the dashboard uses; this file only
// checks it and turns fetchedAt into a Date. Missing values stay null.
import { apiRequest } from "../api.js";

export const FORECAST_PATH = "/api/weather/forecast";

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function normalizeForecast(json) {
  if (!json || !Array.isArray(json.days) || json.days.length === 0) {
    throw new Error("Forecast response has no daily data");
  }
  const fetchedAt = new Date(json.fetchedAt);
  const c = json.current || {};
  return {
    source: json.source || "Open-Meteo",
    fetchedAt: Number.isNaN(fetchedAt.getTime()) ? new Date() : fetchedAt,
    stale: json.stale === true, // true = backend served an older copy (upstream down)
    current: { temp: num(c.temp), humidity: num(c.humidity), wind: num(c.wind), code: num(c.code) },
    days: json.days.map((d) => ({
      date: d.date, // "YYYY-MM-DD" in Asia/Kolkata
      code: num(d.code),
      tMax: num(d.tMax),
      tMin: num(d.tMin),
      rain: num(d.rain),
      rainChance: num(d.rainChance),
      windMax: num(d.windMax),
    })),
  };
}

export async function fetchSindhanurForecast(token, signal) {
  return normalizeForecast(await apiRequest(FORECAST_PATH, { token, signal }));
}
