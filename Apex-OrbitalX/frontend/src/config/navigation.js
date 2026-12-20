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
    about: "Today's work for your crop, the weather and the most important alert." },
  { id: "farm", label: "My Farm", icon: "pin", ready: true,
    about: "Your farm's location, resources, land and time, with field photos." },
  { id: "recommend", label: "Crop Recommendation", icon: "sprout", ready: true,
    about: "Crops compared with your farm. Demonstration rules until the server can recommend crops." },
  { id: "daily", label: "Daily Advisory", icon: "check", ready: true,
    about: "What to do today for your crop and its growth stage." },
  { id: "alerts", label: "Alerts and Notifications", icon: "bell", ready: true,
    about: "Weather, disaster and elephant alerts in one place." },
  { id: "types", label: "Crop Types", icon: "leaf", ready: true,
    about: "Season, varieties, needs and stages of paddy, wheat and sugarcane." },
  { id: "post", label: "Post Processing", icon: "layers", ready: true,
    about: "Handling, cleaning, drying, storage, processing and selling after harvest." },
  { id: "more", label: "More tools", icon: "grid", ready: true,
    about: "All other pages." },
  { id: "overview", label: "Full Dashboard", icon: "chart", ready: true,
    about: "The detailed dashboard: forecast chart, crop groups, sowing calendar and past yields." },
  { id: "today", label: "What to Do Today", icon: "check", ready: true,
    about: "A short daily checklist built from today's real forecast for Sindhanur." },
  { id: "crops", label: "Crop Groups", icon: "leaf", ready: true,
    about: "Crops grown in the Sindhanur area with season, duration and water need (general guidance)." },
  { id: "hazards", label: "Hazard Alerts", icon: "alert", ready: true,
    about: "Drought, flood, heat and storm risk estimated from the real forecast, with links to official IMD warnings.",
    why: "The original alerts (including a cyclone warning) were invented and have been removed." },
  { id: "drought", label: "Drought Index (SPI)", icon: "chart", ready: true,
    about: "PROVISIONAL / EXPERIMENTAL: historical drought index (SPI-1, 3, 6) from IMD rainfall for Sindhanur. Past rainfall only, not a forecast and not a warning." },
  { id: "satellite", label: "Satellite View", icon: "sat", ready: true,
    about: "Planned satellites, official image websites and your fields on a sketch. No satellite is connected yet." },
  { id: "monitoring", label: "Crop Monitoring", icon: "sprout", ready: true,
    about: "Growth stage, your own notes and weather risk for every field." },
  { id: "fields", label: "Field Notes", icon: "pin", ready: true,
    about: "Your own fields, soil wetness, notes and photos with a place. Saved only in this browser." },
  { id: "growth", label: "Crop Growth", icon: "sprout", ready: true,
    about: "Enter a crop and sowing date to see its growth stage and what to do next." },
  { id: "history", label: "Past Records", icon: "clock", ready: true,
    about: "Past rain by season, district crop yields and your own harvests and sales by year." },
  { id: "ai", label: "AI Predictions", icon: "grid", ready: true,
    about: "Coming Soon: a preview of planned predictions. No model works yet." },
  { id: "soil", label: "Soil Health", icon: "layers", ready: true,
    about: "Enter values from your Soil Health Card to get plain-language advice." },
  { id: "market", label: "Mandi Prices", icon: "bag", ready: true,
    about: "How each crop is sold, official price websites and the prices you were told." },
  { id: "finance", label: "Banking and Finance", icon: "bank", ready: true,
    about: "Farm loan information, a loan calculator and your season budget. Not connected to any bank." },
  { id: "wildlife", label: "Elephant Alerts", icon: "paw", ready: true,
    about: "Elephant safety, helplines and your own sightings. No live tracking is connected." },
  { id: "features", label: "All Features", icon: "grid", ready: true,
    about: "Everything the app does, with what works today and what is missing." },
  { id: "profit", label: "Profit Calculator", icon: "coins", ready: true,
    about: "Work out expected cost, revenue and profit from your own numbers." },
  { id: "schemes", label: "Schemes", icon: "doc", ready: true,
    about: "Government schemes for farmers (PM-KISAN, PMFBY, Soil Health Card and more) with official links." },
  { id: "advisory", label: "Advisory", icon: "book", ready: true,
    about: "Practical actions for this week based on the forecast and the season." },
  { id: "handbook", label: "Handbook", icon: "book", ready: true,
    about: "How to sow, water and care for common crops, in English, Hindi and Kannada." },
  { id: "weather", label: "Weather Forecast", icon: "cloud", ready: true,
    about: "Live 16-day Sindhanur forecast chart." },
  { id: "settings", label: "Settings", icon: "gear", ready: true },
];

// Pages reachable from menus/links but not listed in the sidebar.
export const HIDDEN_PAGES = [
  { id: "profile", label: "My Profile", icon: "user", ready: true },
];

// The menu shows only "main" and "services". Everything else is on the "More
// tools" page: the lifecycle stages and the sections below.
export const NAV_SECTIONS = [
  { id: "monitor", label: "Monitor", icon: "sat" },
  { id: "insight", label: "Data & Insight", icon: "chart" },
  { id: "money", label: "Market & Money", icon: "coins" },
  { id: "guides", label: "Guides", icon: "book" },
];
const pages = (ids) => ids.map((id) => NAV_ITEMS.find((item) => item.id === id));
export const NAV_GROUPS = {
  main: pages(["home", "farm", "recommend", "daily", "alerts"]),
  services: pages(["types", "finance", "market", "post"]),
  monitor: pages(["monitoring", "fields", "satellite", "weather", "hazards", "wildlife"]),
  insight: pages(["overview", "history", "drought", "soil", "ai"]),
  money: pages(["profit", "schemes"]),
  guides: pages(["today", "growth", "crops", "handbook", "advisory", "features"]),
  end: pages(["more", "settings"]),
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
