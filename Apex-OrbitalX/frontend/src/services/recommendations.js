// Where crop recommendations come from. The screens only use this file, so the
// server can take over without changing them.
//
// The server has no such endpoint yet. When it does, put its path here:
export const RECOMMENDATION_API = null; // for example "/api/recommendations"
//
// Request (POST, with the login token):
//   { place: {lat, lng}, irrigation, tractor, labour, fertilizer, money,
//     acres, months, start }   see lib/farm.js; fertilizer in kg, money in rupees
// Response:
//   { source: "rules" | "model",
//     results: [{ crop: "Paddy", level: "HIGH" | "MEDIUM" | "LOW",
//                 months: { low, high },
//                 checks: [{ id, state: "good"|"warn"|"bad"|"unknown", text, vars? }] }] }
// check ids: duration, season, water, soil, tractor, labour,
// fertilizer, money (lib/suitability.js)
import { apiRequest } from "../api.js";
import { JOURNEY_CROPS } from "../config/lifecycle.js";
import { CHECK_LABELS, LEVELS, assessAll, sortResults } from "../lib/suitability.js";

const STATES = ["good", "warn", "bad", "unknown"];

// Refuse anything that is not clearly a result, instead of showing a guess.
export function normalizeRecommendations(json) {
  if (!["rules", "model"].includes(json?.source) || !Array.isArray(json.results)) throw new Error("Recommendation response is not valid");
  const results = json.results.map(({ crop, level, months, checks }) => {
    const valid = JOURNEY_CROPS.includes(crop) && LEVELS.includes(level) && months?.low > 0 && months.high >= months.low
      && Array.isArray(checks) && checks.every((c) => CHECK_LABELS[c?.id] && STATES.includes(c.state) && typeof c.text === "string");
    if (!valid) throw new Error("Recommendation response is not valid");
    return { crop, level, months, checks };
  });
  return { source: json.source, results: sortResults(results) };
}

// source "demo" = the demonstration rules in this browser.
export async function fetchRecommendations(farm, { token, signal, month, ph }) {
  if (!RECOMMENDATION_API) return { source: "demo", results: assessAll(farm, { month, ph }) };
  return normalizeRecommendations(await apiRequest(RECOMMENDATION_API, { method: "POST", body: farm, token, signal }));
}
