import { SOWING_DATES } from "../data/sowingDates.js";
import { toISODate } from "./format.js";

// The best day to sow `crop` in or after the month `sow` ({ year, month }, one
// of its usual months), and never before today. If the suggested day has
// passed, it is the first day still possible; late: the good time is over.
export function bestDate(crop, sow, now) {
  const first = `${sow.year}-${String(sow.month).padStart(2, "0")}-01`;
  const today = toISODate(now);
  const earliest = first > today ? first : today;
  const year = earliest.slice(0, 4);
  const time = SOWING_DATES[crop].find((x) => earliest.slice(5) >= x.from && earliest.slice(5) <= x.last);
  if (!time) return null;
  const [from, aim, to] = [time.from, time.aim, time.to].map((day) => `${year}-${day}`);
  const date = earliest > aim ? earliest : aim;
  const late = date > to;
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  return { date, from, to, late, days, why: late ? time.late : time.why, source: time.source };
}
