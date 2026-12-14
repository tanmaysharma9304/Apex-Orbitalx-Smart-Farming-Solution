// Soil Health: rate the farmer's OWN test values against the common Soil
// Health Card ranges (kg/ha for N, P, K; % for organic carbon). GENERAL
// GUIDANCE only: a lab soil test and the local agriculture office decide.

export const SOIL_FIELDS = [
  { id: "ph", label: "pH", unit: "", min: 0, max: 14 },
  { id: "n", label: "Nitrogen", unit: "kg/ha", min: 0, max: 2000, range: [280, 560] },
  { id: "p", label: "Phosphorus", unit: "kg/ha", min: 0, max: 500, range: [10, 25] },
  { id: "k", label: "Potassium", unit: "kg/ha", min: 0, max: 3000, range: [108, 280] },
  { id: "oc", label: "Organic carbon", unit: "%", min: 0, max: 10, range: [0.5, 0.75] },
];

// Returns { errors: {id: message}, values: {id: number} } from raw input strings.
export function parseSoil(raw) {
  const errors = {};
  const values = {};
  for (const f of SOIL_FIELDS) {
    const text = String(raw?.[f.id] ?? "").trim();
    if (text === "") continue;
    const n = Number(text);
    if (!Number.isFinite(n) || n < f.min || n > f.max) errors[f.id] = { min: f.min, max: f.max };
    else values[f.id] = n;
  }
  return { errors, values };
}

// level: 0 = Low, 1 = Medium, 2 = High
const levelOf = (v, [lo, hi]) => (v < lo ? 0 : v <= hi ? 1 : 2);

export function phClass(ph) {
  if (ph < 5.5) return "Strongly acidic";
  if (ph < 6.5) return "Slightly acidic";
  if (ph <= 7.5) return "Neutral (good)";
  if (ph <= 8.5) return "Alkaline";
  return "Strongly alkaline";
}

// Sindhanur crops that usually tolerate each pH band (general guidance).
export function cropsForPh(ph) {
  if (ph < 5.5 || ph > 8.5) return [];
  if (ph < 6.5) return ["Paddy", "Maize", "Groundnut", "Tur"];
  if (ph <= 7.5) return ["Paddy", "Maize", "Jowar", "Cotton", "Chana", "Sunflower"];
  return ["Cotton", "Jowar", "Sunflower", "Chana", "Sugarcane"];
}

export function rateSoil(values) {
  const nutrients = SOIL_FIELDS.filter((f) => f.range && values[f.id] != null)
    .map((f) => ({ id: f.id, value: values[f.id], unit: f.unit, level: levelOf(values[f.id], f.range) }));
  const lows = nutrients.filter((r) => r.level === 0).map((r) => r.id);
  const ph = values.ph;
  const phFix = ph == null ? null : ph < 6 ? "ac" : ph > 8 ? "al" : null;
  const extremePh = ph != null && (ph < 5.5 || ph > 8.5);
  const overall = lows.length > 2 || extremePh ? "Poor" : lows.length || phFix ? "Fair" : "Good";
  return {
    nutrients,
    overall,
    fixes: [...lows, ...(phFix ? [phFix] : [])],
    ph: ph == null ? null : { value: ph, label: phClass(ph), crops: cropsForPh(ph) },
  };
}
