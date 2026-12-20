// Planned predictions. None exists yet. `have` and `missing` follow the Phase 4
// data audits in docs/; update them when the data changes.
export const PREDICTIONS = [
  { id: "yield", name: "Harvest amount", would: "Estimate the harvest of your own field before you cut it.",
    have: "Past yields for the whole Raichur district, for only a few years.",
    missing: "Measured harvests from fields in Sindhanur." },
  { id: "crop", name: "Best crop for my field", would: "Compare crops for your soil, water and season.",
    have: "An estimate of the soil in the area, and past rain.",
    missing: "Results of each crop on fields with a soil test." },
  { id: "pest", name: "Pest and disease risk", would: "Warn when the weather suits a pest or disease.",
    have: "The weather forecast.",
    missing: "Dated records of pest attacks in the area." },
  { id: "price", name: "Market price trend", would: "Show where prices may go before you sell.",
    have: "Links to the official price websites.",
    missing: "Several years of daily prices from nearby markets." },
];
