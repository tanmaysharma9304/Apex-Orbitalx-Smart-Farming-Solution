// "What to Do Today": simple rule-of-thumb checks on the LIVE forecast.
// These are ESTIMATES for general farm work, not field-specific advice
// (Apex OrbitalX has no field sensors or saved fields until Phase 4).
// Each task returns translation keys + values so the page can translate it.
import { rainNextDays } from "./weatherRisk.js";

export const SPRAY_MAX_WIND = 15; // km/h: above this, spray drifts
export const SPRAY_MAX_RAIN_CHANCE = 40; // %: rain soon washes spray off
export const SKIP_IRRIGATION_RAIN = 10; // mm in the next 2 days
export const HUMID = 75; // % relative humidity: fungus risk rises
export const HOT = 37; // °C max temperature

export function todayTasks(forecast) {
  const today = forecast?.days?.[0];
  if (!today) return [];
  const humidity = forecast.current?.humidity;
  const rain2 = rainNextDays(forecast.days, 2);
  const tasks = [];

  // Irrigation
  if (rain2 >= SKIP_IRRIGATION_RAIN) {
    tasks.push({ id: "water", icon: "drop", tone: "ok", title: "Irrigation today",
      text: "Skip irrigation: about {mm} of rain is expected in the next 2 days.", vars: { mm: rain2 } });
  } else if (today.tMax != null && today.tMax >= HOT) {
    tasks.push({ id: "water", icon: "drop", tone: "warn", title: "Irrigation today",
      text: "Hot and dry. If your soil is dry at root depth, irrigate in the evening.", vars: {} });
  } else {
    tasks.push({ id: "water", icon: "drop", tone: "ok", title: "Irrigation today",
      text: "Little rain expected ({mm} in 2 days). Check soil by hand at root depth and irrigate only if it is dry.", vars: { mm: rain2 } });
  }

  // Spraying
  const windy = today.windMax != null && today.windMax > SPRAY_MAX_WIND;
  const wet = (today.rainChance ?? 0) >= SPRAY_MAX_RAIN_CHANCE || (today.rain ?? 0) >= 1;
  tasks.push(windy || wet
    ? { id: "spray", icon: "alert", tone: "warn", title: "Spraying",
        text: windy ? "Avoid spraying today: wind up to {wind} km/h will cause drift." : "Avoid spraying today: rain is likely and will wash it off.",
        vars: { wind: Math.round(today.windMax ?? 0) } }
    : { id: "spray", icon: "check", tone: "ok", title: "Spraying",
        text: "Calm and dry: a suitable day to spray, in the early morning or evening.", vars: {} });

  // Pest & disease
  const humid = (humidity != null && humidity >= HUMID) || (today.rain ?? 0) >= 2;
  tasks.push({ id: "pest", icon: "info", tone: humid ? "warn" : "ok", title: "Pest & disease",
    text: humid ? "Humid or wet weather raises fungus risk. Inspect leaves today." : "Walk the field once and check leaves for spots or insects.", vars: {} });

  // Fertilizer
  tasks.push(rain2 >= SKIP_IRRIGATION_RAIN
    ? { id: "fert", icon: "bag", tone: "warn", title: "Fertilizer",
        text: "Rain expected in 2 days. Delay top-dressing so fertilizer is not washed away.", vars: {} }
    : { id: "fert", icon: "bag", tone: "ok", title: "Fertilizer",
        text: "Top-dress only on moist soil and follow your Soil Health Card dose.", vars: {} });

  // Heat
  if (today.tMax != null && today.tMax >= HOT) {
    tasks.push({ id: "heat", icon: "alert", tone: "warn", title: "Heat",
      text: "Irrigate in the evening and avoid field work at midday.", vars: {} });
  }
  return tasks;
}
