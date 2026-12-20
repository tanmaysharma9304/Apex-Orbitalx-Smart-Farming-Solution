// Prices the farmer was told, saved as notes. These are NOT market data.
//   priceNotes: [{ id, crop, date, market, price, costs }]
import { dateError } from "./fields.js";

export const PRICES_KEY = "priceNotes";
export const MAX_MARKET = 60;
const MAX_PRICE = 1e6;

const amount = (text) => {
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 && n <= MAX_PRICE ? Math.round(n * 100) / 100 : null;
};

// Returns { errors: { field: English message key } } or { entry }.
export function makePrice(crop, { date, market, price, costs }, now) {
  const errors = {};
  const badDate = dateError(date, now);
  if (badDate) errors.date = badDate;
  const name = String(market ?? "").trim().slice(0, MAX_MARKET);
  if (!name) errors.market = "Write the market or buyer.";
  const p = amount(String(price ?? "").trim() || NaN);
  if (!p) errors.price = "Enter a number above 0, up to 10,00,000.";
  const c = String(costs ?? "").trim() === "" ? 0 : amount(costs);
  if (c == null) errors.costs = "Enter a number of 0 or more.";
  else if (p && c > p) errors.costs = "The costs are higher than the price.";
  return Object.keys(errors).length ? { errors } : { entry: { id: now, crop, date, market: name, price: p, costs: c } };
}

export const netPrice = (e) => Math.round((e.price - e.costs) * 100) / 100;

// The highest price after costs among the notes of the newest date's last `days` days.
export function bestOffer(notes, days = 7) {
  if (!notes.length) return null;
  const newest = Math.max(...notes.map((n) => Date.parse(n.date)));
  const recent = notes.filter((n) => newest - Date.parse(n.date) <= days * 864e5);
  return recent.length < 2 ? null : recent.reduce((best, n) => (netPrice(n) > netPrice(best) ? n : best));
}
