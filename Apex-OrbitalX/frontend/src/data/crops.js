// Crops commonly grown in Sindhanur Taluk, grouped like the Home crop tiles.
// GENERAL GUIDANCE: typical season, water need and duration only. No yield or
// suitability numbers (those need the Phase 5 engine). Durations for crops that
// were in the reference come from its CROPS table; the rest are typical ranges.
// names: [English, Hindi, Kannada]. handbook: id in data/handbook.js, if any.
export const CROPS = [
  { id: "Paddy", group: "Cereals", names: ["Paddy", "धान", "ಭತ್ತ"], seasons: ["Kharif", "Summer"], water: "High", days: "120–140", handbook: "Paddy" },
  { id: "Jowar", group: "Cereals", names: ["Jowar (sorghum)", "ज्वार", "ಜೋಳ"], seasons: ["Kharif", "Rabi"], water: "Low", days: "100–120" },
  { id: "Maize", group: "Cereals", names: ["Maize", "मक्का", "ಮೆಕ್ಕೆಜೋಳ"], seasons: ["Kharif", "Rabi"], water: "Medium", days: "100–115", handbook: "Maize" },
  { id: "Wheat", group: "Cereals", names: ["Wheat", "गेहूं", "ಗೋಧಿ"], seasons: ["Rabi"], water: "Medium", days: "110–125", handbook: "Wheat" },
  { id: "Chana", group: "Pulses", names: ["Bengal gram (Chana)", "चना", "ಕಡಲೆ"], seasons: ["Rabi"], water: "Low", days: "95–110" },
  { id: "Tur", group: "Pulses", names: ["Red gram (Tur)", "अरहर (तुअर)", "ತೊಗರಿ"], seasons: ["Kharif"], water: "Low", days: "150–180" },
  { id: "Moong", group: "Pulses", names: ["Green gram (Moong)", "मूंग", "ಹೆಸರು"], seasons: ["Kharif", "Summer"], water: "Low", days: "60–70" },
  { id: "Sunflower", group: "Oilseeds", names: ["Sunflower", "सूरजमुखी", "ಸೂರ್ಯಕಾಂತಿ"], seasons: ["Kharif", "Rabi"], water: "Medium", days: "90–100" },
  { id: "Groundnut", group: "Oilseeds", names: ["Groundnut", "मूँगफली", "ಕಡಲೆಕಾಯಿ"], seasons: ["Kharif", "Summer"], water: "Medium", days: "100–120" },
  { id: "Sesame", group: "Oilseeds", names: ["Sesame", "तिल", "ಎಳ್ಳು"], seasons: ["Kharif"], water: "Low", days: "80–95" },
  { id: "Cotton", group: "Commercial", names: ["Cotton", "कपास", "ಹತ್ತಿ"], seasons: ["Kharif"], water: "Medium", days: "150–180", handbook: "Cotton" },
  { id: "Sugarcane", group: "Commercial", names: ["Sugarcane", "गन्ना", "ಕಬ್ಬು"], seasons: ["Annual"], water: "High", days: "300–365", handbook: "Sugarcane" },
  { id: "Chilli", group: "Horticulture", names: ["Chilli", "मिर्च", "ಮೆಣಸಿನಕಾಯಿ"], seasons: ["Kharif", "Rabi"], water: "Medium", days: "150–170" },
  { id: "Tomato", group: "Horticulture", names: ["Tomato", "टमाटर", "ಟೊಮ್ಯಾಟೊ"], seasons: ["Rabi", "Summer"], water: "Medium", days: "90–120" },
];

const LANG_INDEX = { en: 0, hi: 1, kn: 2 };
export const langIndex = (lang) => LANG_INDEX[lang] ?? 0;
export const pick = (texts, lang) => texts[langIndex(lang)] ?? texts[0];
