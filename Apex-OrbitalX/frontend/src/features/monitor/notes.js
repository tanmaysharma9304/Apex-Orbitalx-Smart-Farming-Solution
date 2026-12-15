// What the farmer saw in the field: [{ id, crop, date, signs: [], note }].
// Signs are plain observations. The app does not name a disease from them.
import { daysSince } from "../../lib/sowing.js";

export const LOG_KEY = "fieldLog";
export const MAX_NOTE = 300;

// [saved value, English label]
export const SIGNS = [
  ["healthy", "Looks healthy"],
  ["yellow", "Yellow leaves"],
  ["spots", "Spots on leaves"],
  ["insects", "Insects"],
  ["weeds", "Weeds"],
  ["dry", "Dry soil"],
  ["water", "Standing water"],
  ["fallen", "Fallen plants"],
];

// Returns { error } (an English message key) or { entry }.
export function makeEntry({ crop, date, signs, note }, now) {
  const days = daysSince(date, now);
  if (days == null) return { error: "Enter a valid date." };
  if (days < 0) return { error: "The date cannot be in the future." };
  const text = String(note ?? "").trim().slice(0, MAX_NOTE);
  const known = SIGNS.map(([id]) => id).filter((id) => signs.includes(id));
  if (!known.length && !text) return { error: "Tick what you saw or write a note." };
  return { entry: { id: now, crop, date, signs: known, note: text } };
}
