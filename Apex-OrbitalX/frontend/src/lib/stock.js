// The farmer's own records of what came in (harvest) and what went out (sales).
// Both stages read both lists, so the app can show what is left. Plain adding
// and multiplying of the farmer's numbers: no market prices, no yield guess.
//   harvestLog: [{ id, crop, date, amount, place? }]
//   sales:      [{ id, crop, date, amount, price, buyer? }]
import { daysSince } from "./sowing.js";

export const HARVEST_KEY = "harvestLog";
export const SALES_KEY = "sales";
export const MAX_AMOUNT = 1e6;
export const MAX_BUYER = 60;

// Amounts are never converted: each crop always uses the same unit.
const TONNES = { amount: "tonnes", price: "₹ per tonne", average: "Average price per tonne" };
const QUINTALS = { amount: "quintals", price: "₹ per quintal", average: "Average price per quintal" };
export const unitsOf = (crop) => (crop === "Sugarcane" ? TONNES : QUINTALS);

// [saved value, English label]
export const PLACES = [["home", "At home"], ["warehouse", "In a warehouse"], ["buyer", "Sent straight to the mill or buyer"], ["other", "Other"]];

const round = (n) => Math.round(n * 100) / 100;

function checkDate(date, now) {
  const days = daysSince(date, now);
  if (days == null) return "Enter a valid date.";
  return days < 0 ? "The date cannot be in the future." : null;
}
// Two decimals is 1 kg in a quintal and 10 kg in a tonne.
function checkNumber(text) {
  const n = round(Number(String(text ?? "").trim() || NaN));
  return Number.isFinite(n) && n > 0 && n <= MAX_AMOUNT ? n : null;
}
const NUMBER_ERROR = "Enter a number above 0, up to 10,00,000.";

// Both return { errors: { field: English message key } } or { entry }.
export function makeHarvest(crop, { date, amount, place }, now) {
  const errors = {};
  const badDate = checkDate(date, now);
  const n = checkNumber(amount);
  if (badDate) errors.date = badDate;
  if (n == null) errors.amount = NUMBER_ERROR;
  if (Object.keys(errors).length) return { errors };
  const entry = { id: now, crop, date, amount: n };
  if (PLACES.some(([id]) => id === place)) entry.place = place;
  return { entry };
}

export function makeSale(crop, { date, amount, price, buyer }, now) {
  const errors = {};
  const badDate = checkDate(date, now);
  const n = checkNumber(amount);
  const p = checkNumber(price);
  if (badDate) errors.date = badDate;
  if (n == null) errors.amount = NUMBER_ERROR;
  if (p == null) errors.price = NUMBER_ERROR;
  if (Object.keys(errors).length) return { errors };
  const entry = { id: now, crop, date, amount: n, price: p };
  const name = String(buyer ?? "").trim().slice(0, MAX_BUYER);
  if (name) entry.buyer = name;
  return { entry };
}

export const saleValue = (sale) => sale.amount * sale.price;

// Totals for one crop's lists. `left` is null until a harvest is recorded,
// and negative when more was sold than harvested (a record is missing or wrong).
export function stockOf(harvests, sales) {
  const sum = (list, value) => round(list.reduce((s, e) => s + value(e), 0));
  const harvested = sum(harvests, (e) => e.amount);
  const sold = sum(sales, (e) => e.amount);
  const money = sum(sales, saleValue);
  return {
    harvested: harvests.length ? harvested : null,
    sold,
    left: harvests.length ? round(harvested - sold) : null,
    money,
    averagePrice: sold > 0 ? money / sold : null,
  };
}
