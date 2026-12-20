// "What should I do today?" for one crop: the Handbook's work for the crop's
// age, adjusted by simple rules on the live forecast. Pure functions, no UI.
// Every item: { id, icon, title, text, vars?, tone: "ok" | "warn" }.
import { CANE_WATER, CROP_TASKS, FOOD_BY_STAGE, LOOK_BY_STAGE, WATER_BY_STAGE } from "../data/cropTasks.js";
import { STAGE_END_DAYS, stageAt } from "../data/growthStages.js";
import { parseISODate, toISODate } from "./format.js";
import { daysSince } from "./sowing.js";
import { SKIP_IRRIGATION_RAIN, todayTasks } from "./todayTasks.js";
import { rainNextDays } from "./weatherRisk.js";

export function addDays(iso, n) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

function caneWater(month) {
  if (month >= 6 && month <= 10) return CANE_WATER.rains;
  return month >= 3 && month <= 5 ? CANE_WATER.summer : CANE_WATER.winter;
}

// iso: sowing date. forecast: normalized forecast, or null when it is not available.
export function dailyPlan(crop, iso, now, forecast) {
  const days = daysSince(iso, now);
  const { index, percent } = stageAt(crop, days);
  const stage = Math.min(index, 3);
  const ends = STAGE_END_DAYS[crop];
  const rain = forecast?.days?.length ? rainNextDays(forecast.days, 2) : 0;
  const wet = rain >= SKIP_IRRIGATION_RAIN;
  const nearHarvest = stage === 3;

  const dated = CROP_TASKS[crop].filter((task) => days >= task.from && days <= task.to);
  // Dated water or fertilizer work replaces the general line, but waits when rain is coming.
  const waits = (task) => wet && (task.id === "water1" || task.id === "urea2");
  const today = dated.filter((task) => !waits(task)).map(({ id, icon, title, text }) => ({ id, icon, title, text, tone: "warn" }));
  const has = (...ids) => today.some((task) => ids.includes(task.id));
  if (index < 4) {
    if (!has("water1", "drain")) today.push(wet && !nearHarvest
      ? { id: "water", icon: "drop", title: "Water", text: "Wait before you irrigate. About {mm} of rain may come in 2 days.", vars: { mm: rain }, tone: "warn" }
      : { id: "water", icon: "drop", title: "Water", text: crop === "Sugarcane" && !nearHarvest ? caneWater(new Date(now).getMonth() + 1) : (WATER_BY_STAGE[crop]?.[stage] ?? "Reduce water, then stop before harvest."), tone: "ok" });
    if (!has("urea2")) today.push(wet && stage < 2
      ? { id: "food", icon: "bag", title: "Fertilizer", text: "Do not give fertilizer before this rain. It can wash away.", tone: "warn" }
      : { id: "food", icon: "bag", title: "Fertilizer", text: FOOD_BY_STAGE[stage], tone: "ok" });
    today.push({ id: "look", icon: "leaf", title: "Check the crop", text: LOOK_BY_STAGE[stage], tone: "ok" });
  } else {
    today.push({ id: "past", icon: "bag", title: "Harvest time", text: "The usual time for this crop has passed. Harvest if it is ripe, or check the sowing date.", tone: "warn" });
  }

  // Only the two weather rules that do not repeat the work above.
  const weather = todayTasks(forecast).filter((task) => task.id === "spray" || task.id === "heat");

  const upcoming = [
    ...CROP_TASKS[crop].filter((task) => task.from > days).map((task) => ({ id: task.id, title: task.title, text: task.text, date: addDays(iso, task.from) })),
  ].slice(0, 3);

  return {
    days, index, percent, today, weather, upcoming,
    next: index < 3 ? { index: index + 1, date: addDays(iso, ends[index] + 1) } : null,
    harvest: addDays(iso, ends[3]),
  };
}
