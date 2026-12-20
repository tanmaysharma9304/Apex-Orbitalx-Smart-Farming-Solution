// Dated work for each crop, taken only from the Handbook text in
// data/handbook.js. Days are counted from the sowing or planting date.
// GENERAL GUIDANCE: confirm with your Raitha Samparka Kendra or UAS Raichur.
// "harvest" windows are the typical durations in data/crops.js.
export const CROP_TASKS = {
  Paddy: [
    { id: "weed1", from: 20, to: 25, icon: "leaf", title: "First weeding", text: "Remove weeds about 20 days after sowing." },
    { id: "weed2", from: 40, to: 45, icon: "leaf", title: "Second weeding", text: "Remove weeds again at about 40 days." },
    { id: "drain", from: 110, to: 120, icon: "drop", title: "Drain the field", text: "Let the water out 10 days before harvest." },
    { id: "harvest", from: 120, to: 140, icon: "bag", title: "Harvest", text: "Harvest when 80 of 100 grains are golden." },
  ],
  Wheat: [
    { id: "water1", from: 20, to: 25, icon: "drop", title: "First irrigation", text: "Irrigate when the crown roots form. Do not miss this one." },
    { id: "urea2", from: 26, to: 32, icon: "bag", title: "Second half of urea", text: "Give it after the first irrigation. Follow your soil test for the amount." },
    { id: "rust", from: 60, to: 90, icon: "info", title: "Look for yellow rust", text: "Check the leaves for yellow powder in lines." },
    { id: "harvest", from: 110, to: 125, icon: "bag", title: "Harvest", text: "Harvest when the straw is golden." },
  ],
  Sugarcane: [
    { id: "earth", from: 90, to: 120, icon: "layers", title: "Earth up the rows", text: "Pull soil to the base of the cane and cover the ground with dry leaves." },
    { id: "rot", from: 150, to: 270, icon: "info", title: "Look for red rot", text: "Check the cane for drying leaves and red patches inside." },
    { id: "harvest", from: 300, to: 365, icon: "bag", title: "Harvest", text: "Harvest at 10 to 12 months. Agree the date with the mill first." },
  ],
};

// Plain names for the four stages. Sugarcane has no grain, so its names differ.
export const STAGES_OF = {
  Paddy: ["Young plants", "Growing", "Flowers and grain", "Ripening"],
  Wheat: ["Young plants", "Growing", "Flowers and grain", "Ripening"],
  Sugarcane: ["Young plants", "New shoots", "Cane growth", "Ripening"],
};

// Watering by stage (the four stages of data/growthStages.js).
export const WATER_BY_STAGE = {
  Paddy: [
    "Keep the soil wet. Our guides do not agree about standing water for young paddy, so ask your Raitha Samparka Kendra.",
    "Keep 2 to 5 cm of standing water until flowering.",
    "Do not let the field dry now.",
    "Stop watering and drain the field 10 days before harvest.",
  ],
  Wheat: [
    "Give the first irrigation 20 to 25 days after sowing.",
    "Irrigate when new shoots are forming.",
    "Irrigate at flowering and when the grain is filling.",
    "Reduce water, then stop before harvest.",
  ],
};
// Sugarcane is watered by season, not by stage.
export const CANE_WATER = {
  summer: "Irrigate every 7 to 10 days in summer.",
  winter: "Irrigate every 15 to 20 days in winter.",
  rains: "In the rainy season, irrigate only when the soil is dry at root depth.",
};

export const FOOD_BY_STAGE = [
  "Give only the first (basal) fertilizer dose now.",
  "This is the stage for urea in parts. Use the amount from your soil test.",
  "Do not give heavy fertilizer now.",
  "Our guides give no fertilizer step this close to harvest.",
];
export const LOOK_BY_STAGE = [
  "Walk the rows and fill empty gaps.",
  "Look for weeds, yellow leaves and insects.",
  "Look for pests and disease on the whole plant.",
  "Check how ripe the crop is. Plan workers, storage and sale.",
];
