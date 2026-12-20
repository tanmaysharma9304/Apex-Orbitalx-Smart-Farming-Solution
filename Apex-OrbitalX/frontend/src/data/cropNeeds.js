// What one hectare of each crop needs, from published sources (SOURCES below).
// General figures: not measured in Sindhanur, and no replacement for a soil test.
//   seed  - kg to sow. pieces: cane pieces with three buds
//   npk   - recommended N, P2O5 and K2O in kg
//   cost  - rupees in 2021-22: what farmers paid plus their family's own work,
//           without rent for their own land (cost A2+FL of the national survey)
export const CROP_NEEDS = {
  Paddy: {
    seed: [59.8, 59.8], npk: [150, 75, 75], cost: 71186, sources: ["survey", "paddyDose"],
  },
  Wheat: {
    seed: [100, 125], npk: [100, 75, 50], cost: 32636, sources: ["survey", "wheatDose", "wheatSeed"],
    note: "Most wheat in this survey gave a low harvest. With full watering the cost can be higher.",
  },
  // The survey counts very little seed cane, so it must include ratoon crops.
  // Its seed figure is not used.
  Sugarcane: {
    seed: [6000, 7000], pieces: 38000, npk: [250, 75, 190], cost: 78681, sources: ["survey", "caneDose", "caneSeed"],
    note: "This cost seems to include ratoon cane, which needs no new seed. A new planting can cost more.",
  },
};

// [what it gives, name, link]
export const SOURCES = {
  survey: ["Cost, and paddy seed", "Government of India, cost of cultivation survey, Karnataka 2021-22",
    "https://desagri.gov.in/wp-content/uploads/2023/06/CS-Consolidated-Crop-year-wise-2021-22-4.xlsx"],
  paddyDose: ["Paddy fertilizer", "UAS Raichur, Agricultural Research Station Gangavathi",
    "http://aicrip-intranet.in/Documents/AicripSite/Centers/15%20Gangavathi.pdf"],
  wheatDose: ["Wheat fertilizer", "UAS Dharwad dose, Madras Agricultural Journal 2012",
    "https://masujournal.org/store_file/archive/99-10-12-715-718.pdf"],
  wheatSeed: ["Wheat seed", "Vikaspedia, Government of India",
    "https://vikaspedia.in/agriculture/crop-production/package-of-practices/cereals-and-millets/wheat"],
  caneDose: ["Sugarcane fertilizer", "UAS Dharwad dose, Journal of Farm Sciences 2026",
    "https://epubs.icar.org.in/index.php/JFS/issue/download/4850/1728"],
  caneSeed: ["Sugarcane seed", "Indian Institute of Sugarcane Research, Indian Journal of Agricultural Sciences 2011",
    "https://epubs.icar.org.in/index.php/IJAgS/article/download/8451/3404/18198"],
};
