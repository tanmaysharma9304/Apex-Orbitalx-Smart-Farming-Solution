// General sowing months (GENERAL GUIDANCE, not a field-specific recommendation).
// Source: the sowing-month table in the original Apex OrbitalX prototype (CD.sow).
// Farmers should confirm timing with the local Raitha Samparka Kendra or
// UAS Raichur. Months are 1-12.
// Paddy: the prototype also listed December and January. That second crop needs
// Tungabhadra canal water that is not released every year, so it is not a usual
// sowing time here (see SECOND_CROP in lib/suitability.js).
// names: [English, Hindi, Kannada] - from the original handbook (HB/CN).
export const SOWING_CALENDAR = [
  { id: "Paddy", names: ["Paddy", "धान", "ಭತ್ತ"], months: [6, 7], season: "Kharif" },
  { id: "Maize", names: ["Maize", "मक्का", "ಮೆಕ್ಕೆಜೋಳ"], months: [6, 7, 10, 11, 12], season: "Kharif / Rabi" },
  { id: "Cotton", names: ["Cotton", "कपास", "ಹತ್ತಿ"], months: [6, 7], season: "Kharif" },
  { id: "Tur", names: ["Red gram (Tur)", "अरहर (तुअर)", "ತೊಗರಿ"], months: [6, 7], season: "Kharif" },
  { id: "Chana", names: ["Bengal gram (Chana)", "चना", "ಕಡಲೆ"], months: [10, 11, 12], season: "Rabi" },
  { id: "Groundnut", names: ["Groundnut", "मूँगफली", "ಕಡಲೆಕಾಯಿ"], months: [6, 7, 1, 2], season: "Kharif / Summer" },
  { id: "Ragi", names: ["Ragi (finger millet)", "रागी", "ರಾಗಿ"], months: [7, 8, 1, 2], season: "Kharif / Summer" },
  { id: "Wheat", names: ["Wheat", "गेहूं", "ಗೋಧಿ"], months: [11, 12], season: "Rabi" },
  { id: "Sugarcane", names: ["Sugarcane", "गन्ना", "ಕಬ್ಬು"], months: [1, 2, 3, 7, 8], season: "Annual" },
];

const LANG_INDEX = { en: 0, hi: 1, kn: 2 };
export const cropName = (crop, lang) => crop.names[LANG_INDEX[lang] ?? 0];

// Crops whose window is open this month, then those opening next month.
export function sowingWindows(month) {
  const next = (month % 12) + 1;
  const now = SOWING_CALENDAR.filter((c) => c.months.includes(month));
  const soon = SOWING_CALENDAR.filter((c) => !c.months.includes(month) && c.months.includes(next));
  return { now, soon, next };
}
