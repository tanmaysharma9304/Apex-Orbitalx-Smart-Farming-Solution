import { STAGES } from "./lifecycle.js";

// All pages that are not lifecycle stages (those are in config/lifecycle.js).
// `ready: true` pages are implemented; the others open a "Coming soon" page
// that says honestly why they are not available yet.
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
  { id: "hazards", label: "Hazard Alerts", icon: "alert", ready: true,
    about: "Drought, flood, heat and storm risk estimated from the real forecast, with links to official IMD warnings.",
    why: "The original alerts (including a cyclone warning) were invented and have been removed." },
  { id: "drought", label: "Drought Index (SPI)", icon: "chart", ready: true,
    about: "PROVISIONAL / EXPERIMENTAL: historical drought index (SPI-1, 3, 6) from IMD rainfall for Sindhanur. Past rainfall only, not a forecast and not a warning." },
  { id: "fields", label: "My Fields", icon: "pin", ready: false,
    about: "Your own geotagged fields, saved to your account.",
    why: "Needs new database tables for fields. The original showed four made-up fields." },
  { id: "growth", label: "Crop Growth", icon: "sprout", ready: true,
    about: "Enter a crop and sowing date to see its growth stage and what to do next." },
  { id: "history", label: "Farm History", icon: "book", ready: false,
    about: "Crops you grew in past seasons, saved to your account instead of only this browser.",
    why: "Needs a database table for crop history." },
  { id: "soil", label: "Soil Health", icon: "layers", ready: true,
    about: "Enter values from your Soil Health Card to get plain-language advice." },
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
];

// Sidebar groups. The lifecycle stages are shown between "main" and "tools".
const pages = (ids) => ids.map((id) => NAV_ITEMS.find((item) => item.id === id));
export const NAV_GROUPS = {
  main: pages(["home", "today"]),
  tools: pages(["weather", "hazards", "drought", "soil", "growth", "crops", "handbook", "advisory", "profit", "schemes"]),
  farm: pages(["fields", "history", "settings"]),
};

// Earlier "Coming soon" pages that are now part of a stage. Old links still work.
// Invented numbers from the original prediction and price screens were not kept.
export const MOVED_PAGES = {
  predict: "choose-crop",
  planner: "choose-crop",
  irrigation: "water-nutrients",
  mandi: "sell",
};

const ALL_PAGES = [...NAV_ITEMS, ...HIDDEN_PAGES, ...STAGES];

export const DEFAULT_PAGE = "home";

export function findPage(id) {
  const target = Object.hasOwn(MOVED_PAGES, id) ? MOVED_PAGES[id] : id;
  return ALL_PAGES.find((page) => page.id === target) || null;
}
