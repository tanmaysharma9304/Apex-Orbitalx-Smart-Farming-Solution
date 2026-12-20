// The farmer's fields and what they see on the ground, saved with
// useFarmerStorage until the server has tables for them.
//   fields:       [{ id, name, crop?, area?, areaUnit?, place?: {lat, lng} }]  from the old form;
//                 fields are now added on My Farm, see lib/farmFields.js
//   observations: [{ id, fieldId, date, moisture?, note?, place?, photo?: true }]
// Photos are kept separately, see lib/photoStore.js.
import { isPlace, placeError } from "./place.js";
import { daysSince } from "./sowing.js";

export const FIELDS_KEY = "fields";
export const OBSERVATIONS_KEY = "observations";
export const MAX_NAME = 40;
export const MAX_NOTE = 300;

// Soil wetness judged by hand. [saved value, English label]
export const MOISTURE = [["dry", "Dry"], ["moist", "Moist"], ["wet", "Wet"], ["water", "Standing water"]];

export const listOf = (saved) => (Array.isArray(saved) ? saved : []);

// Fields that have a location, ready for <AreaSketch>.
export const placesOf = (fields) => fields.filter((f) => f.place).map((f) => ({ id: f.id, label: f.name, place: f.place }));

export function dateError(date, now) {
  const days = daysSince(date, now);
  if (days == null) return "Enter a valid date.";
  return days < 0 ? "The date cannot be in the future." : null;
}

// Returns { errors: { field: English message key } } or { entry }.
export function makeObservation(fields, raw, now) {
  const errors = {};
  const field = fields.find((f) => String(f.id) === String(raw.fieldId));
  if (!field) errors.fieldId = "Choose a field.";
  const badDate = dateError(raw.date, now);
  if (badDate) errors.date = badDate;
  const badPlace = placeError(raw.place);
  if (badPlace) errors.place = badPlace;
  const note = String(raw.note ?? "").trim().slice(0, MAX_NOTE);
  const moisture = MOISTURE.some(([id]) => id === raw.moisture) ? raw.moisture : "";
  if (!errors.fieldId && !note && !moisture && !raw.photo) errors.moisture = "Add the soil wetness, a note or a photo.";
  if (Object.keys(errors).length) return { errors };
  const entry = { id: now, fieldId: field.id, date: raw.date };
  if (moisture) entry.moisture = moisture;
  if (note) entry.note = note;
  if (isPlace(raw.place)) entry.place = raw.place;
  if (raw.photo) entry.photo = true;
  return { entry };
}

// What the farmer's own newest field note says about a crop. Not a diagnosis.
//   "none" - no note in the last RECENT_DAYS days
export const RECENT_DAYS = 14;
export function conditionOf(notes, now) {
  const newest = notes.find((n) => n.signs.length);
  if (!newest || daysSince(newest.date, now) > RECENT_DAYS) return { state: "none", signs: [], date: newest?.date ?? null };
  const problems = newest.signs.filter((s) => s !== "healthy");
  return { state: problems.length ? "check" : "healthy", signs: problems, date: newest.date };
}
