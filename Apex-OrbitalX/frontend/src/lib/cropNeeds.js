// Seed, fertilizer and money a crop needs on the farmer's own land.
import { CROP_NEEDS } from "../data/cropNeeds.js";

export const ACRES_PER_HECTARE = 2.471;

// 264.9 -> 265, 72021 -> 72000. These are estimates, so no false precision.
const tidy = (n) => (n < 10 ? Number(n.toFixed(1)) : n < 1000 ? Math.round(n) : Number(n.toPrecision(3)));

// kg of nutrients -> kg of the fertilizers sold in shops.
// DAP is 18% N and 46% P2O5, urea 46% N, MOP (potash) 60% K2O.
export function bagsFor([n, p, k]) {
  const dap = p / 0.46;
  return { urea: (n - dap * 0.18) / 0.46, dap, mop: k / 0.6 };
}

export function needsOf(crop, acres) {
  const { seed, pieces, npk, cost } = CROP_NEEDS[crop];
  const ha = (Number(acres) || 0) / ACRES_PER_HECTARE;
  const bags = Object.fromEntries(Object.entries(bagsFor(npk)).map(([id, kg]) => [id, tidy(kg * ha)]));
  return {
    seed: { low: tidy(seed[0] * ha), high: tidy(seed[1] * ha) },
    ...(pieces && { pieces: tidy(pieces * ha) }),
    bags,
    fertilizer: Number((bags.urea + bags.dap + bags.mop).toFixed(1)),
    money: tidy(cost * ha),
  };
}
