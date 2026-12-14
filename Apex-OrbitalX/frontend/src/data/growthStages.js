// Texts are [English, Hindi, Kannada], copied from reference/existing-frontend.html.
// GENERAL GUIDANCE only: confirm with your Raitha Samparka Kendra or UAS Raichur.

// Typical days after sowing at which each of the 4 stages ends (from the reference GRD table).
export const STAGE_END_DAYS = {"Paddy":[25,65,95,130], "Wheat":[20,60,90,120], "Sugarcane":[45,150,270,360], "Maize":[20,50,80,110], "Cotton":[30,80,130,170]};

export const STAGE_NAMES = [
  ["Establishment","स्थापना","ಸ್ಥಾಪನೆ"],
  ["Vegetative growth","वानस्पतिक वृद्धि","ಬೆಳವಣಿಗೆ ಹಂತ"],
  ["Flowering & grain/boll set","फूल और दाना/टिंडा बनना","ಹೂ ಮತ್ತು ಕಾಳು/ಕಾಯಿ ಕಟ್ಟುವಿಕೆ"],
  ["Maturity & harvest","पकना और कटाई","ಪಕ್ವತೆ ಮತ್ತು ಕೊಯ್ಲು"],
];

// What to do in each stage (same order as STAGE_NAMES).
export const STAGE_TIPS = [
  ["Keep soil moist, not flooded. Fill gaps in rows. Apply only the basal fertilizer dose.","मिट्टी नम रखें, पानी भरें नहीं। खाली जगह भरें। सिर्फ बेसल खाद दें।","ಮಣ್ಣನ್ನು ತೇವವಾಗಿಡಿ, ನೀರು ನಿಲ್ಲಿಸಬೇಡಿ. ಖಾಲಿ ಜಾಗ ತುಂಬಿ. ಮೂಲ ಗೊಬ್ಬರ ಮಾತ್ರ ಹಾಕಿ."],
  ["Irrigate regularly. Give the first nitrogen top-dressing and weed the field.","नियमित सिंचाई करें। पहली यूरिया टॉप-ड्रेसिंग दें और निराई करें।","ನಿಯಮಿತವಾಗಿ ನೀರು ಕೊಡಿ. ಮೊದಲ ಯೂರಿಯಾ ಮೇಲುಗೊಬ್ಬರ ಹಾಕಿ, ಕಳೆ ತೆಗೆಯಿರಿ."],
  ["Do not let the field dry now. Watch for pests and disease; avoid heavy fertilizer.","अब खेत सूखने न दें। कीट और रोग पर नज़र रखें; ज़्यादा खाद न दें।","ಈಗ ಹೊಲ ಒಣಗಲು ಬಿಡಬೇಡಿ. ಕೀಟ ಮತ್ತು ರೋಗ ಗಮನಿಸಿ; ಹೆಚ್ಚು ಗೊಬ್ಬರ ಬೇಡ."],
  ["Reduce, then stop irrigation as in the Handbook. Plan labour, storage and sale.","हैंडबुक के अनुसार सिंचाई घटाएँ फिर बंद करें। मज़दूर, भंडारण और बिक्री की योजना बनाएँ।","ಕೈಪಿಡಿಯಂತೆ ನೀರು ಕಡಿಮೆ ಮಾಡಿ, ನಂತರ ನಿಲ್ಲಿಸಿ. ಕೂಲಿ, ಸಂಗ್ರಹಣೆ, ಮಾರಾಟ ಯೋಜಿಸಿ."],
];

// Stage for a crop at `days` after sowing: index 0-3, or 4 when past the typical harvest.
export function stageAt(cropId, days) {
  const ends = STAGE_END_DAYS[cropId];
  const index = ends.findIndex((end) => days <= end);
  return { index: index < 0 ? 4 : index, percent: Math.max(0, Math.min(100, Math.round((days / ends[3]) * 100))) };
}
