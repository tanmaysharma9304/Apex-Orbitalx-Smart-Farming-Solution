// What the farmer gave the field: [{ id, crop, date, kind, what, amount }].
// "what" and "amount" are the farmer's own words; the app does not judge them.
import { daysSince } from "../../lib/sowing.js";

export const RECORDS_KEY = "fieldInputs";
export const MAX_TEXT = 60;

// [saved value, English label]
export const KINDS = [["water", "Watering"], ["fertilizer", "Fertilizer"], ["manure", "Compost or manure"]];

// Returns { error } (an English message key) or { entry }.
export function makeRecord({ crop, date, kind, what, amount }, now) {
  if (!KINDS.some(([id]) => id === kind)) return { error: "Choose what you gave." };
  const days = daysSince(date, now);
  if (days == null) return { error: "Enter a valid date." };
  if (days < 0) return { error: "The date cannot be in the future." };
  const text = (v) => String(v ?? "").trim().slice(0, MAX_TEXT);
  // The name box is only for fertilizer and manure.
  return { entry: { id: now, crop, date, kind, what: kind === "water" ? "" : text(what), amount: text(amount) } };
}

// The newest record of each kind: { water: entry | undefined, ... }. Entries are newest first.
export const latestByKind = (entries) =>
  Object.fromEntries(KINDS.map(([kind]) => [kind, entries.find((e) => e.kind === kind)]));
