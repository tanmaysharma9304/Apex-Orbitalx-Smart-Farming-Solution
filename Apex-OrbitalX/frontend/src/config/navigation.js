// Sidebar menu, in the same order and with the same icons as the original
// dashboard. `ready: true` pages are implemented; the others open a
// "Coming soon" page that says honestly when and why they will arrive.
//
// Removed from the original on purpose:
//   - "Crop Health" photo scan: it only cycled through 3 canned results.
//     It returns when a real disease-detection model exists.

export const NAV_ITEMS = [
  { id: "home", label: "Home", icon: "home", ready: true,
    about: "Your farm dashboard: live Sindhanur weather, estimated weather risks, crop groups, sowing calendar and advisories." },
  { id: "today", label: "What to Do Today", icon: "check", ready: true,
    about: "A short daily checklist built from today's real forecast for Sindhanur." },
  { id: "crops", label: "Crop Groups", icon: "leaf", ready: true,
    about: "Crops grown in the Sindhanur area with season, duration and water need (general guidance)." },
  { id: "predict", label: "Agriculture Prediction", icon: "chart", ready: false, plannedFor: "Phase 5",
    about: "Crop suitability and yield estimates calculated on the server from soil, climate and your field data.",
    why: "The original screen showed typed-in placeholder numbers. Real estimates need the Phase 5 calculation engine." },
  { id: "hazards", label: "Hazard Alerts", icon: "alert", ready: true,
    about: "Drought, flood, heat and storm risk estimated from the real forecast, with links to official IMD warnings.",
    why: "The original alerts (including a cyclone warning) were invented and have been removed." },
  { id: "drought", label: "Drought Index (SPI)", icon: "chart", ready: true,
    about: "PROVISIONAL / EXPERIMENTAL: historical drought index (SPI-1, 3, 6) from IMD rainfall for Sindhanur. Past rainfall only, not a forecast and not a warning." },
  { id: "fields", label: "My Fields", icon: "pin", ready: false, plannedFor: "Phase 4",
    about: "Your own geotagged fields, saved to your account.",
    why: "Needs new database tables for fields. The original showed four made-up fields." },
  { id: "irrigation", label: "Irrigation", icon: "drop", ready: false, plannedFor: "Phase 4",
    about: "Whether each of your fields needs water today, based on forecast rain and your crop.",
    why: "Depends on your saved fields (Phase 4)." },
  { id: "growth", label: "Crop Growth", icon: "sprout", ready: true,
    about: "Enter a crop and sowing date to see its growth stage and what to do next." },
  { id: "history", label: "Farm History", icon: "book", ready: false, plannedFor: "Phase 4",
    about: "Crops you grew in past seasons, saved to your account instead of only this browser.",
    why: "Needs a database table for crop history." },
  { id: "soil", label: "Soil Health", icon: "layers", ready: true,
    about: "Enter values from your Soil Health Card to get plain-language advice." },
  { id: "mandi", label: "Mandi Prices", icon: "chart", ready: false, plannedFor: "Phase 6",
    about: "Real market prices for Sindhanur and nearby mandis from Agmarknet (data.gov.in).",
    why: "The original prices were randomly generated, so they are not shown." },
  { id: "profit", label: "Profit Calculator", icon: "coins", ready: true,
    about: "Work out expected cost, revenue and profit from your own numbers." },
  { id: "schemes", label: "Schemes", icon: "doc", ready: true,
    about: "Government schemes for farmers (PM-KISAN, PMFBY, Soil Health Card and more) with official links." },
  { id: "advisory", label: "Advisory", icon: "book", ready: true,
    about: "Practical actions for this week based on the forecast and the season." },
  { id: "handbook", label: "Handbook", icon: "book", ready: true,
    about: "How to sow, water and care for common crops, in English, Hindi and Kannada." },
  { id: "weather", label: "Weather & Satellite", icon: "sat", ready: true,
    about: "Live 16-day Sindhanur forecast chart. Satellite (NDVI) views are clearly marked as simulated." },
  { id: "settings", label: "Settings", icon: "gear", ready: true },
];

// Pages reachable from menus/links but not listed in the sidebar.
export const HIDDEN_PAGES = [
  { id: "profile", label: "My Profile", icon: "user", ready: true },
  { id: "planner", label: "Crop Planner", icon: "sprout", ready: false, plannedFor: "Phase 5",
    about: "Which crop is best for the next months, from climate history, soil and your resources." },
];

const ALL_PAGES = [...NAV_ITEMS, ...HIDDEN_PAGES];

export const DEFAULT_PAGE = "home";

export function findPage(id) {
  return ALL_PAGES.find((page) => page.id === id) || null;
}
