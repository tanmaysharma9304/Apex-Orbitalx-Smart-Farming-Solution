// Harvest dates from typical crop lengths, and the farmer's own harvest plan.
import { CROPS } from "../../data/crops.js";
import { parseISODate, toISODate } from "../../lib/format.js";
import { daysSince } from "../../lib/sowing.js";

export const PLAN_KEY = "harvestPlan"; // { Paddy: { date, method? } }
export const METHODS = [["hand", "By hand"], ["machine", "By machine"], ["both", "By hand and machine"]];
export const RAIN_FROM = 7; // show the rain forecast this many days before harvest
const MAX_AHEAD = 730;

const addDays = (iso, n) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

// The usual crop length in days, e.g. "120–140" -> [120, 140].
export const cropDays = (crop) => CROPS.find((c) => c.id === crop).days.split("–").map(Number);

// The usual harvest time for a sowing date. phase: "before" | "now" | "after".
export function harvestWindow(crop, sowingDate, now) {
  const [min, max] = cropDays(crop);
  const days = daysSince(sowingDate, now);
  return {
    from: addDays(sowingDate, min),
    to: addDays(sowingDate, max),
    daysLeft: min - days,
    rainFrom: addDays(sowingDate, min - RAIN_FROM),
    phase: days < min ? "before" : days <= max ? "now" : "after",
  };
}

// An error message (English key), or null. A plan may be in the past (already cut).
export function planError(date, sowingDate, now) {
  const days = daysSince(date, now);
  if (days == null) return "Enter a valid date.";
  if (days < -MAX_AHEAD) return "That date is too far ahead. Check the year.";
  if (sowingDate && date <= sowingDate) return "The harvest date must be after the sowing date.";
  if (!sowingDate && days > MAX_AHEAD) return "That date is too old. Check the year.";
  return null;
}

// Things to arrange. Some lines depend on the farmer's saved resources. No
// moisture or ripeness numbers, because we have no checked source for them.
const MACHINES = {
  own: "Check that your cutting tools or machine work.",
  hire: "Book the harvester or cutting tools you hire.",
  none: "Find out where you can hire a harvester or cutting tools.",
};
export function harvestChecklist(crop, resources) {
  const { machines, workers } = resources || {};
  const list = [
    { id: "ripe", text: "Ask your Raitha Samparka Kendra how to tell that the crop is ready." },
    { id: "rain", text: "Look at the rain forecast before you cut." },
    MACHINES[machines]
      ? { id: `machines-${machines}`, text: MACHINES[machines] }
      : { id: "machines", text: "Arrange a harvester or cutting tools." },
  ];
  if (workers === "hired" || workers === "both") list.push({ id: "workers", text: "Agree the work days with your workers." });
  if (crop === "Sugarcane") {
    list.push(
      { id: "mill", text: "Agree the cutting date with the sugar mill or buyer." },
      { id: "transport", text: "Arrange transport for the cane." },
    );
  } else {
    list.push(
      { id: "dry", text: "Choose a clean, dry place to dry and store the grain." },
      { id: "bags", text: "Arrange bags and transport." },
    );
  }
  return list;
}
