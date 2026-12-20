// Elephants, or signs of them, that the farmer noted. Private notes on this
// device: not verified, not shared and not an alert for other people.
//   sightings: [{ id, date, kind, note?, place? }]
import { MAX_NOTE, dateError } from "./fields.js";
import { isPlace, placeError } from "./place.js";

export const SIGHTINGS_KEY = "sightings";
// [saved value, English label]
export const SIGHTING_KINDS = [["seen", "Elephants seen"], ["tracks", "Footprints or dung"], ["damage", "Damaged crop"], ["heard", "Heard from others"]];

// Returns { errors: { field: English message key } } or { entry }.
export function makeSighting({ date, kind, note, place }, now) {
  const errors = {};
  const badDate = dateError(date, now);
  if (badDate) errors.date = badDate;
  if (!SIGHTING_KINDS.some(([id]) => id === kind)) errors.kind = "Choose what you noticed.";
  const badPlace = placeError(place);
  if (badPlace) errors.place = badPlace;
  if (Object.keys(errors).length) return { errors };
  const entry = { id: now, date, kind };
  const text = String(note ?? "").trim().slice(0, MAX_NOTE);
  if (text) entry.note = text;
  if (isPlace(place)) entry.place = place;
  return { entry };
}
