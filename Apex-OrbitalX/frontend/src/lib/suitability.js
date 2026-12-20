// DEMONSTRATION RULES for crop suitability. They compare the farmer's answers
// with the general guidance already in this app. No agriculture expert has
// checked them and no model is used, so every screen that shows them says so.
// They are used only until the server can recommend crops: see
// services/recommendations.js. analysis/crop_requirements.csv, where checked
// requirements belong, is still empty.
//
// No scores or percentages. Each check is "good", "warn", "bad" or "unknown":
//   LOW    - any "bad", or five or more "warn" (more than half of the checks)
//   MEDIUM - any "warn", or the soil could not be checked
//   HIGH   - everything else
import { JOURNEY_CROPS } from "../config/lifecycle.js";
import { SOWING_CALENDAR } from "../data/cropCalendar.js";
import { CROPS } from "../data/crops.js";
import { needsOf } from "./cropNeeds.js";
import { addMonths } from "./farm.js";
import { cropsForPh } from "./soil.js";

const DAYS = 30.4;
export const LEVELS = ["HIGH", "MEDIUM", "LOW"];
export const LEVEL_LABELS = { HIGH: "HIGH suitability", MEDIUM: "MEDIUM suitability", LOW: "LOW suitability" };
export const STATE_LABELS = { good: "Fits", warn: "Take care", bad: "Does not fit", unknown: "Not checked" };
export const STATE_ICONS = { good: "check", warn: "alert", bad: "cross", unknown: "info" };

export const CHECK_LABELS = {
  duration: "Time", season: "Season", water: "Water", soil: "Soil", tractor: "Tractor", labour: "Workers",
  fertilizer: "Fertilizer", money: "Money",
};
// What the farmer could change when a check is "bad".
export const FIXES = {
  duration: "Change the months. Each crop needs its own time.",
  season: "Wait for the next sowing time.",
  water: "Arrange more water, or ask about crops that need less.",
  soil: "Ask the Raitha Samparka Kendra how to improve the soil.",
};

// Crops where the Handbook's sowing dates end before the calendar month does.
const LATE_MONTHS = { Wheat: [12] };
// Paddy in December and January: possible only with second-crop canal water.
const SECOND_CROP = { Paddy: [12, 1] };
const WORK = {
  Paddy: "Transplanting and weeding paddy need many workers.",
  Sugarcane: "Planting, earthing up and cutting cane need many workers.",
};

export function daysOf(crop) {
  const [low, high] = CROPS.find((c) => c.id === crop).days.split("–").map(Number);
  return { low, high };
}
export function monthsOf(crop) {
  const { low, high } = daysOf(crop);
  return { low: Math.round(low / DAYS), high: Math.round(high / DAYS) };
}

// "About 4 to 5 months"
export const monthsText = ({ low, high }, t) => (low === high ? t("About {n} months", { n: low }) : t("About {a} to {b} months", { a: low, b: high }));

const calendar = (crop) => SOWING_CALENDAR.find((c) => c.id === crop).months;
// Months from `month` until the crop can be sown. 0 = it can be sown now.
const waitFor = (crop, month) => Math.min(...calendar(crop).map((m) => (m - month + 12) % 12));
const MAX_WAIT = 2;

// The chosen months start at the chosen month, so waiting for the sowing time
// leaves fewer months for the crop.
function duration(crop, months, month) {
  const { low, high } = daysOf(crop);
  const wait = waitFor(crop, month);
  const days = months * DAYS + 5;
  const left = days - (wait <= MAX_WAIT ? wait * DAYS : 0);
  if (low > days) return ["bad", "This crop needs more time than you chose."];
  if (low > left) return ["bad", "You must wait for the sowing time. Too few months are left after that."];
  if (high > left) return ["warn", "Only a short-duration variety will finish in time."];
  if (high < days * 0.5) return ["bad", "This crop takes less than half of the time you chose."];
  if (high < days * 0.65) return ["warn", "This crop finishes early. You would need another crop for the other months."];
  return ["good", "It can finish in the time you chose."];
}

function season(crop, month) {
  const wait = waitFor(crop, month);
  if (wait === 0) {
    return LATE_MONTHS[crop]?.includes(month)
      ? ["warn", "This is late. The Handbook says to sow by 25 November."]
      : ["good", "This is a usual sowing month."];
  }
  const vars = { month: ((month - 1 + wait) % 12) + 1 };
  if (SECOND_CROP[crop]?.includes(month)) return ["bad", "It cannot be sown this month. A second crop needs extra canal water, which is not given every year. The next sowing time is {month}.", vars];
  return wait <= MAX_WAIT ? ["warn", "The usual sowing time starts in {month}.", vars] : ["bad", "This is not its season. The next sowing time is {month}.", vars];
}

function water(crop, irrigation) {
  if (irrigation === "full") return ["good", "You have water for the whole season."];
  if (crop === "Wheat") {
    return irrigation === "limited"
      ? ["warn", "Check that you have water for 4 to 6 irrigations."]
      : ["bad", "Our guide expects 4 to 6 irrigations. Rain alone does not give that."];
  }
  return irrigation === "limited"
    ? ["warn", "This crop needs a lot of water. It can suffer when water is short."]
    : ["bad", "This crop needs a lot of water. Rain alone is not enough."];
}

// ph: only from the farmer's own soil test, never from the area estimate.
function soil(crop, irrigation, ph) {
  if (ph != null && (ph < 5.5 || ph > 8.5)) return ["bad", "Your soil test shows a pH that is hard for most crops."];
  if (ph != null && crop !== "Wheat") {
    return cropsForPh(ph).includes(crop)
      ? ["good", "The pH from your soil test is usual for this crop."]
      : ["warn", "The pH from your soil test is not the usual one for this crop."];
  }
  if (crop === "Paddy" && irrigation !== "rain") return ["good", "The Raichur district plan says irrigated land here grows crops on all soil types."];
  return ["unknown", "Get a soil test before you decide."];
}

const tractor = (has) => (has === "none"
  ? ["warn", "Land preparation is hard without a tractor. Ask about hiring one."]
  : ["good", "You can prepare the land with a tractor."]);

function labour(crop, has) {
  if (has === "yes") return ["good", "You have workers."];
  if (WORK[crop]) return ["warn", WORK[crop]];
  return has === "limited" ? ["good", "Wheat needs fewer workers than transplanted paddy."] : ["warn", "Find workers or a machine for harvest first."];
}

// Too little fertilizer or money is never "bad": both can still be arranged.
function fertilizer(need, has) {
  const vars = { need, have: Number(has) };
  return vars.have >= need
    ? ["good", "This crop needs about {need} kg on your land. You have {have} kg.", vars]
    : ["warn", "This crop needs about {need} kg on your land. You have {have} kg. Plan to buy the rest.", vars];
}

function money(crop, need, has) {
  const vars = { need, have: Number(has) };
  if (vars.have >= need) return ["good", "Farmers spent about ₹{need} on this much land in 2021-22. You have ₹{have}. Keep extra, prices can be higher now.", vars];
  return ["warn", crop === "Sugarcane"
    ? "Farmers spent about ₹{need} on this much land in 2021-22. You have ₹{have}. You are paid only after 10 to 12 months."
    : "Farmers spent about ₹{need} on this much land in 2021-22. You have ₹{have}. Ask your bank about a crop loan.", vars];
}

// month: the month the farmer wants to start in (1-12).
export function assessCrop(crop, farm, { month, ph = null }) {
  const needs = needsOf(crop, farm.acres);
  const checks = Object.entries({
    duration: duration(crop, farm.months, month),
    season: season(crop, month),
    water: water(crop, farm.irrigation),
    soil: soil(crop, farm.irrigation, ph),
    tractor: tractor(farm.tractor),
    labour: labour(crop, farm.labour),
    fertilizer: fertilizer(needs.fertilizer, farm.fertilizer),
    money: money(crop, needs.money, farm.money),
  }).map(([id, [state, text, vars]]) => ({ id, state, text, ...(vars && { vars }) }));
  const count = (state) => checks.filter((c) => c.state === state).length;
  const level = count("bad") || count("warn") >= 5 ? "LOW" : count("warn") || count("unknown") ? "MEDIUM" : "HIGH";
  return { crop, level, months: monthsOf(crop), checks };
}

const rank = (r) => [LEVELS.indexOf(r.level), ...["bad", "warn", "unknown"].map((s) => r.checks.filter((c) => c.state === s).length)];
export function sortResults(results) {
  return [...results].sort((a, b) => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((v, k) => v !== y[k]);
    return i < 0 ? 0 : x[i] - y[i];
  });
}

export const assessAll = (farm, options) => sortResults(JOURNEY_CROPS.map((crop) => assessCrop(crop, farm, options)));

// For each crop, the first usual sowing month from `start` in which it fits the
// farmer's answers, and the months it needs. Crops that never fit are left out.
export function suggestPlans(farm, start, options) {
  return JOURNEY_CROPS.flatMap((crop) => {
    const sow = addMonths(start, waitFor(crop, start.month));
    // This season can be too late or too short of something: then try the next ones.
    for (let i = 0; i < 12; i++) {
      const from = addMonths(sow, i);
      if (!calendar(crop).includes(from.month)) continue;
      const months = monthsOf(crop).high;
      const result = assessCrop(crop, { ...farm, months }, { ...options, month: from.month });
      if (result.level !== "LOW") return [{ crop, level: result.level, months, sow: from, harvest: addMonths(from, months), late: result.checks.some((c) => c.id === "season" && c.state === "warn") }];
    }
    return [];
  }).sort((a, b) => a.sow.year - b.sow.year || a.sow.month - b.sow.month);
}

// When a crop chosen for `start` would be sown and harvested.
export function cropTiming(crop, start) {
  const sow = addMonths(start, waitFor(crop, start.month));
  return { sow, harvest: addMonths(sow, monthsOf(crop).high) };
}
