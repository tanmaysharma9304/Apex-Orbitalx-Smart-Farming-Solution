// Historical-average yields of Raichur DISTRICT (GET /api/yield/baseline).
// The backend does all the arithmetic. This file only checks the response, so
// the panel can never show numbers without their label, or a crop without
// records as if it had some. Plain averages: not a prediction, not a forecast.
import { apiRequest } from "../api.js";

export const YIELD_LABEL = "Raichur district historical proxy — not Sindhanur-specific";
export const AREA_UNITS = ["acres", "hectares"];
export const MAX_AREA = 10000; // same limit as the backend

const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v) => (typeof v === "string" ? v : "");

// All fields or nothing: a half-filled result is not shown.
function numbers(obj, keys) {
  const out = Object.fromEntries(keys.map((k) => [k, num(obj?.[k])]));
  return Object.values(out).includes(null) ? null : out;
}

export function normalizeYieldBaseline(json) {
  if (json?.label !== YIELD_LABEL) throw new Error("Yield response is not labelled as a district proxy");
  if (!Array.isArray(json.crops) || json.crops.length === 0) throw new Error("Yield response has no crops");
  return {
    label: json.label,
    method: str(json.method),
    yieldUnit: str(json.yieldUnit),
    productionUnit: str(json.productionUnit),
    area: num(json.area?.value) ? { value: json.area.value, unit: str(json.area.unit) } : null,
    source: { attribution: str(json.source?.attribution), reusePermission: str(json.source?.reusePermission) },
    crops: json.crops.map((c) => {
      const seasons = (Array.isArray(c.seasons) ? c.seasons : []).map((s) => {
        const statistics = numbers(s.statistics, ["mean", "median", "min", "max", "stdDev"]);
        return {
          season: str(s.season),
          observations: num(s.observations) ?? 0,
          firstYear: str(s.firstYear),
          lastYear: str(s.lastYear),
          statistics,
          production: statistics && numbers(s.production, ["atMean", "atMedian", "atMin", "atMax"]),
          notes: (Array.isArray(s.notes) ? s.notes : []).map(str).filter(Boolean),
        };
      });
      return { id: str(c.id), name: str(c.name), seasons, available: c.available === true && seasons.some((s) => s.statistics) };
    }),
  };
}

// "" -> required, "abc" / 0 / too large -> invalid. Never corrects the farmer's number.
export function parseArea(text) {
  const s = String(text ?? "").trim();
  if (!s) return { value: null, error: "required" };
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n <= MAX_AREA ? { value: n, error: null } : { value: null, error: "invalid" };
}

export async function fetchYieldBaseline(token, { area, unit = "acres", signal } = {}) {
  const query = area == null ? "" : `?area=${encodeURIComponent(area)}&unit=${encodeURIComponent(unit)}`;
  return normalizeYieldBaseline(await apiRequest(`/api/yield/baseline${query}`, { token, signal }));
}
