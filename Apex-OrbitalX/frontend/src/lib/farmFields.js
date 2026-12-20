// A farmer can have up to 4 fields. Each field has its own copy of everything
// in OWN_KEYS: the farm answers, crop, sowing date, records and soil test.
// Saved with useFarmerStorage(FARM_FIELDS_KEY): { active: "f2", list: [{ id, name }] }.
// Field "f1" keeps the keys used before there were several fields, so nothing
// a farmer saved earlier is lost.
import { RESOURCE_QUESTIONS } from "./farm.js";

export const FARM_FIELDS_KEY = "farmFields";
export const FIELD_IDS = ["f1", "f2", "f3", "f4"];
export const MAX_FIELDS = FIELD_IDS.length;

export const OWN_KEYS = [
  "farm", "resources", "journey", "growth", "sowing", "soil", "doneToday", "farmPhotos",
  "fieldLog", "fieldInputs", "harvestPlan", "harvestLog", "sales", "profit",
  "chooseChecklist", "prepare", "harvestChecklist", "storageChecklist", "sellChecklist",
];

export const storageKey = (farmerId, name, field = "f1") =>
  `apex:${farmerId}:${field !== "f1" && OWN_KEYS.includes(name) ? `${field}:` : ""}${name}`;

// Always at least one field, in order, and one of them active.
export function parseFields(saved) {
  const list = FIELD_IDS.flatMap((id) => {
    const found = Array.isArray(saved?.list) ? saved.list.find((f) => f?.id === id) : null;
    return found ? [{ id, name: typeof found.name === "string" ? found.name : "" }] : [];
  });
  if (!list.length) list.push({ id: "f1", name: "" });
  return { list, active: list.some((f) => f.id === saved?.active) ? saved.active : list[0].id };
}

export const freeId = (list) => FIELD_IDS.find((id) => !list.some((f) => f.id === id)) ?? null;

// The farmer's own name for the field, or "Field 2".
export const fieldName = (field, t) => field.name || t("Field {n}", { n: field.id.slice(1) });

// Tractor and workers usually stay the same from field to field, so a new field
// starts with them. Place, water, land, fertilizer and money do not.
export function startAnswers(farm) {
  const same = RESOURCE_QUESTIONS.map((q) => q.id).filter((id) => id !== "irrigation" && farm?.[id]);
  return same.length ? Object.fromEntries(same.map((id) => [id, farm[id]])) : null;
}
