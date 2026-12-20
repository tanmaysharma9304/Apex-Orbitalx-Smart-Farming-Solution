// What the assistant may use to answer: the same facts the app already shows
// this farmer, as plain English text. It goes to Google Gemini through our
// server, so no name, phone number or place of the field may be added here.
import { JOURNEY_CROPS } from "../config/lifecycle.js";
import { STAGES_OF } from "../data/cropTasks.js";
import { HANDBOOK, HANDBOOK_SECTIONS } from "../data/handbook.js";
import { dailyPlan } from "./advisory.js";
import { needsOf } from "./cropNeeds.js";
import { startOf } from "./farm.js";
import { toISODate } from "./format.js";
import { bestDate } from "./sowDate.js";
import { dateError } from "./sowing.js";
import { assessAll, cropTiming, monthsOf } from "./suitability.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = (iso) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const fill = (text, vars) => Object.entries(vars ?? {}).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, k === "month" ? MONTHS[v - 1] : typeof v === "number" ? Math.round(v * 10) / 10 : v), text);
const span = ({ low, high }) => (low === high ? `${low}` : `${low} to ${high}`);

function needs(crop, acres) {
  const n = needsOf(crop, acres);
  return `- ${crop}, ${acres} acre(s): seed ${span(n.seed)} kg${n.pieces ? ` (${n.pieces} cane pieces with 3 buds)` : ""}; fertilizer ${n.fertilizer} kg in all = urea ${n.bags.urea} kg + DAP ${n.bags.dap} kg + MOP (potash) ${n.bags.mop} kg; cost Rs ${n.money} for the whole crop in 2021-22`;
}

// farm, crop, date and forecast may be null.
export function assistantFacts({ farm, crop, date, forecast, alerts = [], ph = null, now }) {
  const start = startOf(farm, new Date(now));
  const lines = [`Today: ${day(toISODate(now))}. Place: Sindhanur Taluk.`];

  if (farm) {
    lines.push(`This field: ${farm.acres} acres. Water: ${{ full: "all season", limited: "limited", rain: "rain only" }[farm.irrigation]}. Tractor: ${{ own: "own", rent: "rented", none: "not available" }[farm.tractor]}. Workers: ${{ yes: "available", limited: "only a few", none: "hard to find" }[farm.labour]}.`,
      `The farmer has ${farm.fertilizer} kg fertilizer and Rs ${farm.money} for it, and wants to start in ${MONTHS[start.month - 1]} ${start.year} for ${farm.months} months.`,
      "Crops compared with this field (trial rules, not an expert):");
    for (const r of assessAll(farm, { month: start.month, ph })) {
      lines.push(`- ${r.crop}: ${r.level}. ${r.checks.filter((c) => c.state === "bad" || c.state === "warn").map((c) => fill(c.text, c.vars)).join(" ")}`);
    }
  } else lines.push("The farmer has not described the field yet. They can do it on the page My Farm.");

  if (!crop) lines.push("No crop chosen yet. The page Crop Recommendation compares crops.");
  else if (dateError(crop, date, now)) lines.push(`Chosen crop: ${crop}, not sown yet.`);
  else {
    const plan = dailyPlan(crop, date, now, forecast);
    lines.push(`Chosen crop: ${crop}, sown on ${day(date)}, day ${plan.days}, stage: ${STAGES_OF[crop][Math.min(plan.index, 3)]}. Expected harvest around ${day(plan.harvest)}.`, "Work for today:");
    for (const x of [...plan.today, ...plan.weather]) lines.push(`- ${x.title}: ${fill(x.text, x.vars)}`);
    for (const x of plan.upcoming) lines.push(`- Later, ${day(x.date)}: ${x.title}. ${x.text}`);
  }

  lines.push("Best time to sow:");
  for (const id of JOURNEY_CROPS) {
    const best = bestDate(id, cropTiming(id, start).sow, new Date(now));
    if (best) lines.push(`- ${id}: ${best.late ? "earliest possible" : "best date"} ${day(best.date)}; good time ${day(best.from)} to ${day(best.to)}; takes ${span(monthsOf(id))} months. ${best.why}`);
  }
  lines.push("What each crop needs (general figures):");
  for (const id of JOURNEY_CROPS) for (const acres of new Set([1, farm?.acres ?? 1])) lines.push(needs(id, acres));

  if (forecast?.days?.length) {
    lines.push("Forecast (Open-Meteo):");
    for (const d of forecast.days.slice(0, 7)) lines.push(`- ${day(d.date)}: rain ${d.rain ?? "unknown"} mm, chance ${d.rainChance ?? "unknown"}%, max ${d.tMax ?? "unknown"} C, wind ${d.windMax ?? "unknown"} km/h`);
    lines.push(alerts.length ? `Estimated risks, next 16 days: ${alerts.map((a) => `${a.id} ${a.level}`).join(", ")}. Not official warnings.` : "The forecast shows no weather risk above low.");
  } else lines.push("The live forecast is not available.");

  lines.push("Crop guide:");
  for (const id of JOURNEY_CROPS) lines.push(`- ${id}: ${HANDBOOK_SECTIONS.map((s, i) => `${s[0]}: ${HANDBOOK[id][i + 1][0]}`).join(" ")}`);
  return lines.join("\n");
}
