// Profit Calculator: plain arithmetic on the farmer's OWN numbers.
// The result is an ESTIMATE: it is only as good as the inputs.

export const PROFIT_FIELDS = [
  { id: "area", label: "Land area", unit: "acres", required: true },
  { id: "seed", label: "Seeds cost", unit: "₹" },
  { id: "fert", label: "Fertilizer cost", unit: "₹" },
  { id: "lab", label: "Labour cost", unit: "₹" },
  { id: "irr", label: "Irrigation cost", unit: "₹" },
  { id: "oth", label: "Other expenses", unit: "₹" },
  { id: "prod", label: "Expected production", unit: "quintals", required: true },
  { id: "price", label: "Expected price", unit: "₹ per quintal", required: true },
];
const COSTS = ["seed", "fert", "lab", "irr", "oth"];
const MAX = 1e9;

// Returns { errors: {id: "required"|"invalid"}, values, ready } from raw strings.
export function parseProfit(raw) {
  const errors = {};
  const values = {};
  for (const f of PROFIT_FIELDS) {
    const text = String(raw?.[f.id] ?? "").trim();
    if (text === "") {
      if (f.required) errors[f.id] = "required";
      else values[f.id] = 0;
      continue;
    }
    const n = Number(text);
    if (!Number.isFinite(n) || n < 0 || n > MAX || (f.id === "area" && n === 0)) errors[f.id] = "invalid";
    else values[f.id] = n;
  }
  return { errors, values, ready: Object.keys(errors).length === 0 };
}

export function computeProfit(v) {
  const cost = COSTS.reduce((s, k) => s + (v[k] || 0), 0);
  const revenue = v.prod * v.price;
  return {
    cost,
    revenue,
    profit: revenue - cost,
    costPerAcre: cost / v.area,
    breakEven: v.prod > 0 ? cost / v.prod : null, // ₹ per quintal needed to cover costs
  };
}
