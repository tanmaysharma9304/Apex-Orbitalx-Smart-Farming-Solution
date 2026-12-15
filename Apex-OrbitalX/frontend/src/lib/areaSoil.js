// Usual soil around Sindhanur, from the backend (GET /api/soil/area).
// These are computer-modelled estimates (ISRIC SoilGrids), NOT a test of the
// farmer's field. They are shown as they are and never rated Good or Poor.
import { apiRequest } from "../api.js";

export const AREA_SOIL_PATH = "/api/soil/area";

function estimate(e) {
  const values = [e?.mean, e?.likelyLow, e?.likelyHigh];
  if (!values.every((v) => typeof v === "number" && Number.isFinite(v))) throw new Error("Area soil response is incomplete");
  return { mean: e.mean, low: e.likelyLow, high: e.likelyHigh };
}

export function normalizeAreaSoil(json) {
  // Refuse anything not clearly marked as an estimate, so it can never be
  // shown by mistake as a real soil test.
  if (json?.kind !== "area-estimate" || json.fieldTested !== false) throw new Error("Area soil response is not marked as an estimate");
  return {
    ph: estimate(json.ph), clay: estimate(json.clay), sand: estimate(json.sand), silt: estimate(json.silt),
    texture: typeof json.texture === "string" ? json.texture : null,
    points: json.points, source: String(json.source || ""), licence: String(json.licence || ""),
  };
}

export async function fetchAreaSoil(token, signal) {
  return normalizeAreaSoil(await apiRequest(AREA_SOIL_PATH, { token, signal }));
}
