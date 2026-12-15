// Historical-average yields of Raichur DISTRICT (GET /api/yield/baseline).
// The backend does all the arithmetic. This file only checks the response, so
// the panel can never show numbers without their label, or a crop without
// records as if it had some. Plain averages: not a prediction, not a forecast.
import { apiRequest } from "../api.js";

export const YIELD_LABEL = "Raichur district historical proxy — not Sindhanur-specific";
export const AREA_UNITS = ["acres", "hectares"];
export const MAX_AREA = 10000; // same limit as the backend
export const YIELD_UNIT = "tonnes/hectare";
export const PRODUCTION_UNIT = "tonnes";

const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v) => (typeof v === "string" ? v : "");
const list = (v) => (Array.isArray(v) ? v : []);

// All fields or nothing: a half-filled result is not shown.
function numbers(obj, keys) {
  const out = Object.fromEntries(keys.map((k) => [k, num(obj?.[k])]));
  return Object.values(out).includes(null) ? null : out;
}

export function normalizeYieldBaseline(json) {
  if (json?.label !== YIELD_LABEL) throw new Error("Yield response is not labelled as a district proxy");
  // Other units (cotton is in bales) must never be shown as tonnes.
  if (json.yieldUnit !== YIELD_UNIT || json.productionUnit !== PRODUCTION_UNIT) throw new Error("Yield response has unexpected units");
  if (!Array.isArray(json.crops) || json.crops.length === 0) throw new Error("Yield response has no crops");
  return {
    label: json.label,
    method: str(json.method),
    yieldUnit: json.yieldUnit,
    productionUnit: json.productionUnit,
    area: num(json.area?.value) && num(json.area?.hectares) && AREA_UNITS.includes(json.area.unit)
      ? { value: json.area.value, unit: json.area.unit, hectares: json.area.hectares } : null,
    source: { attribution: str(json.source?.attribution), reusePermission: str(json.source?.reusePermission) },
    crops: json.crops.map((c) => {
      const seasons = list(c.seasons).map((s) => {
        const statistics = numbers(s.statistics, ["mean", "median", "min", "max", "stdDev"]);
        return {
          season: str(s.season),
          observations: num(s.observations) ?? 0,
          firstYear: str(s.firstYear),
          lastYear: str(s.lastYear),
          years: list(s.years).map(str),
          yearsWithoutData: list(s.yearsWithoutData).map(str),
          statistics,
          production: statistics && numbers(s.production, ["atMean", "atMedian", "atMin", "atMax"]),
          notes: list(s.notes).map(str).filter(Boolean),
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
  // Plain numbers only: Number() alone would also accept "0x10" and "1e3".
  const n = /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) && n > 0 && n <= MAX_AREA ? { value: n, error: null } : { value: null, error: "invalid" };
}

export async function fetchYieldBaseline(token, { area, unit = "acres", signal } = {}) {
  // "unit" always comes first: this address differs from the one used before
  // replies became no-cache, so a browser cannot reuse an old one-hour copy.
  const query = `?unit=${encodeURIComponent(unit)}${area == null ? "" : `&area=${encodeURIComponent(area)}`}`;
  return normalizeYieldBaseline(await apiRequest(`/api/yield/baseline${query}`, { token, signal }));
}
