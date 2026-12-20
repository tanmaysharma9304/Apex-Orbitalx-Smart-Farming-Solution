// One field of the farm: the only things the farmer is asked. Saved with
// useFarmerStorage(FARM_KEY) until the server has a table for it.
//   { place: {lat, lng}, irrigation, tractor, labour, fertilizer, money, acres, months, start }
// fertilizer: kg, all kinds together. money: rupees. Both for this field.
// start: "2027-06", the month the farmer wants to begin, or "" for this month.
import { isPlace, placeError } from "./place.js";
import { MAX_AREA } from "./sowing.js";

export const FARM_KEY = "farm";
export const MAX_MONTHS = 36;
export const MONTH_CHOICES = [4, 6, 12, 18];

// [saved value, English label, English help text]
export const RESOURCE_QUESTIONS = [
  { id: "irrigation", label: "Water for the crop", icon: "drop", options: [
    ["full", "Water all season", "Canal or borewell until harvest"],
    ["limited", "Limited water", "Not enough for the whole season"],
    ["rain", "Rain only", "No canal or borewell"],
  ] },
  { id: "tractor", label: "Tractor", icon: "gear", options: [
    ["own", "I have one"], ["rent", "I can rent one"], ["none", "Not available"],
  ] },
  { id: "labour", label: "Workers", icon: "user", options: [
    ["yes", "Available"], ["limited", "Only a few"], ["none", "Hard to find"],
  ] },
];

// Amounts for this field. 0 is an answer too.
export const MAX_AMOUNT = 1e9;
export const AMOUNT_QUESTIONS = [
  { id: "fertilizer", label: "Fertilizer you have or can buy (kg)", unit: "kg", icon: "bag", error: "Enter the kg, 0 or more." },
  { id: "money", label: "Money for this field (₹)", unit: "₹", icon: "coins", error: "Enter the rupees, 0 or more." },
];

export const EMPTY_FARM = { place: null, irrigation: "", tractor: "", labour: "", fertilizer: "", money: "", acres: "", months: "", start: "" };

// The four steps of the setup and the answers each one needs. Land comes before
// resources, because what a crop needs depends on the acres.
export const FARM_STEPS = [
  { id: "place", title: "Where is this field?", short: "Location", fields: ["place"] },
  { id: "land", title: "How much land is in this field?", short: "Land", fields: ["acres"] },
  { id: "resources", title: "What do you have for farming?", short: "Resources", fields: [...RESOURCE_QUESTIONS, ...AMOUNT_QUESTIONS].map((q) => q.id) },
  { id: "time", title: "When will you start, and for how many months?", short: "Time", fields: ["months"] },
];

const START = /^\d{4}-(0[1-9]|1[0-2])$/;
export const startValue = ({ year, month }) => `${year}-${String(month).padStart(2, "0")}`;
export function addMonths({ year, month }, n) {
  const i = year * 12 + month - 1 + n;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}
// The month the farmer starts in. A month that has passed becomes this month.
export function startOf(farm, now) {
  const today = { year: now.getFullYear(), month: now.getMonth() + 1 };
  if (!START.test(farm?.start ?? "") || farm.start <= startValue(today)) return today;
  const [year, month] = farm.start.split("-").map(Number);
  return { year, month };
}

const numberOf = (raw) => (String(raw ?? "").trim() === "" ? NaN : Number(raw));

// Returns { errors: { field: English message key }, farm }. farm is null until every answer is valid.
export function parseFarm(raw) {
  const errors = {};
  if (!isPlace(raw?.place)) errors.place = "Mark your farm first.";
  else if (placeError(raw.place)) errors.place = placeError(raw.place);
  for (const { id, options } of RESOURCE_QUESTIONS) {
    if (!options.some(([value]) => value === raw?.[id])) errors[id] = "Choose one answer.";
  }
  const amounts = {};
  for (const { id, error } of AMOUNT_QUESTIONS) {
    amounts[id] = numberOf(raw?.[id]); // older farms saved a word here: ask again
    if (!(amounts[id] >= 0 && amounts[id] <= MAX_AMOUNT)) errors[id] = error;
  }
  const acres = numberOf(raw?.acres);
  if (!(acres > 0 && acres <= MAX_AREA)) errors.acres = "Enter acres above 0, up to 10,000.";
  const months = numberOf(raw?.months);
  if (!(Number.isInteger(months) && months >= 1 && months <= MAX_MONTHS)) errors.months = "Enter whole months from 1 to 36.";
  if (Object.keys(errors).length) return { errors, farm: null };
  const { place } = raw;
  const resources = Object.fromEntries(RESOURCE_QUESTIONS.map(({ id }) => [id, raw[id]]));
  return { errors, farm: { place: { lat: place.lat, lng: place.lng }, ...resources, ...amounts, acres, months, start: START.test(raw.start ?? "") ? raw.start : "" } };
}

// The same answers in the shape the older pages read (lib/farmResources.js),
// so the farmer is not asked twice. Other saved answers stay as they are.
export function toResources(farm, saved) {
  const next = { ...saved, land: farm.acres, landUnit: "acres", machines: { own: "own", rent: "hire", none: "none" }[farm.tractor] };
  if (farm.money > 0) next.budget = farm.money;
  else delete next.budget;
  if (farm.irrigation === "rain") next.water = "rain";
  else if (next.water === "rain") delete next.water;
  return next;
}
