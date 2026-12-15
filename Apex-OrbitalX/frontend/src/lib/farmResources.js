// What the farmer has to work with: things they know without any test.
// Saved with useFarmerStorage(RESOURCES_KEY), so any stage can read it.
export const RESOURCES_KEY = "resources";

// Every question is optional. Options are [saved value, English label].
export const RESOURCE_FIELDS = [
  { id: "land", label: "Land size", type: "number", max: 10000, units: ["acres", "hectares"] },
  { id: "water", label: "Water source", options: [["canal", "Canal"], ["borewell", "Borewell"], ["both", "Canal and borewell"], ["rain", "Rain only"], ["other", "Other"]] },
  { id: "soilColour", label: "Soil colour", options: [["black", "Black"], ["red", "Red"], ["mixed", "Mixed"], ["unsure", "Not sure"]] },
  { id: "manure", label: "Compost or manure", options: [["enough", "Enough for my land"], ["some", "A little"], ["none", "None"]] },
  { id: "machines", label: "Tractor and tools", options: [["own", "I own them"], ["hire", "I hire them"], ["none", "None"]] },
  { id: "workers", label: "Workers", options: [["family", "Family"], ["hired", "Hired workers"], ["both", "Family and hired workers"]] },
  { id: "budget", label: "Budget for this season", unit: "₹", type: "number", max: 1e9 },
];

export const EMPTY_RESOURCES = { ...Object.fromEntries(RESOURCE_FIELDS.map((f) => [f.id, ""])), landUnit: "acres" };

// Returns { errors: {id: {max}}, values: {id: number | option} }. Empty answers are left out.
export function parseResources(raw) {
  const errors = {};
  const values = {};
  for (const f of RESOURCE_FIELDS) {
    const text = String(raw?.[f.id] ?? "").trim();
    if (text === "") continue;
    if (f.options) {
      if (f.options.some(([id]) => id === text)) values[f.id] = text;
      continue;
    }
    const n = Number(text);
    if (!Number.isFinite(n) || n <= 0 || n > f.max) errors[f.id] = { max: f.max };
    else values[f.id] = n;
  }
  if (values.land != null) values.landUnit = raw.landUnit === "hectares" ? "hectares" : "acres";
  return { errors, values };
}
