// The farmer's own sowing record, one per crop: { Paddy: {date, method, ...} }.
// Saved with useFarmerStorage(SOWING_KEY).
import { STAGE_END_DAYS } from "../data/growthStages.js";
import { parseISODate } from "./format.js";

export const SOWING_KEY = "sowing";
const DAY_MS = 864e5;

// Ways of sowing to choose from: [saved value, English label].
export const SOWING_METHODS = {
  Paddy: [["transplant", "Transplanted seedlings"], ["direct", "Direct sowing"], ["other", "Other"]],
  Wheat: [["rows", "Sown in rows"], ["broadcast", "Scattered by hand"], ["other", "Other"]],
  Sugarcane: [["setts", "Cane pieces (setts)"], ["seedlings", "Seedlings"], ["other", "Other"]],
};
export const EMPTY_SOWING = { date: "", method: "", variety: "", area: "", areaUnit: "acres" };
export const MAX_AREA = 10000;

// Whole days from an ISO date to `now`, counted in local calendar days.
export function daysSince(iso, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return null;
  const date = parseISODate(iso);
  const today = new Date(now);
  return Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - date) / DAY_MS);
}

// An error message (English key) for the date, or null when it can be used.
export function dateError(crop, iso, now) {
  const days = daysSince(iso, now);
  if (days == null) return "Enter a valid date.";
  if (days < 0) return "The sowing date cannot be in the future.";
  if (days > STAGE_END_DAYS[crop][3] + 365) return "That date is more than a year past harvest. Check the year.";
  return null;
}

// Returns { errors: {date?, area?}, record }. Empty optional answers are left out.
export function parseSowing(crop, raw, now) {
  const errors = {};
  const record = { date: raw.date };
  const problem = dateError(crop, raw.date, now);
  if (problem) errors.date = problem;
  if (SOWING_METHODS[crop].some(([id]) => id === raw.method)) record.method = raw.method;
  const variety = String(raw.variety ?? "").trim().slice(0, 60);
  if (variety) record.variety = variety;
  const area = String(raw.area ?? "").trim();
  if (area) {
    const n = Number(area);
    if (!Number.isFinite(n) || n <= 0 || n > MAX_AREA) errors.area = true;
    else Object.assign(record, { area: n, areaUnit: raw.areaUnit === "hectares" ? "hectares" : "acres" });
  }
  return { errors, record };
}

// The sowing date of a crop. The Crop Growth page follows one crop at a time
// ("growth"): when it follows this crop its date wins, as it may be newer.
export const sowingDateOf = (crop, growth, sowing) =>
  (growth?.crop === crop && growth.date) || sowing?.[crop]?.date || null;
