// Texts are [English, Hindi, Kannada], copied from reference/existing-frontend.html.
// GENERAL GUIDANCE only: confirm with your Raitha Samparka Kendra or UAS Raichur.

// Rating labels: Low / Medium / High.
export const SOIL_LEVELS = [
  ["Low","कम","ಕಡಿಮೆ"],
  ["Medium","मध्यम","ಮಧ್ಯಮ"],
  ["High","अधिक","ಹೆಚ್ಚು"],
];

// Fixes for a low nutrient (n, p, k, oc) or acidic (ac) / alkaline (al) soil.
export const SOIL_FIXES = {
  n: ["Add FYM/compost or green manure; split urea doses.","गोबर खाद/कम्पोस्ट या हरी खाद डालें; यूरिया किस्तों में दें।","ಕೊಟ್ಟಿಗೆ ಗೊಬ್ಬರ/ಕಂಪೋಸ್ಟ್ ಅಥವಾ ಹಸಿರೆಲೆ ಗೊಬ್ಬರ ಹಾಕಿ; ಯೂರಿಯಾ ಕಂತುಗಳಲ್ಲಿ."],
  p: ["Add SSP or DAP at sowing as per soil card.","बुवाई पर मिट्टी कार्ड के अनुसार SSP या DAP दें।","ಬಿತ್ತನೆ ವೇಳೆ ಮಣ್ಣಿನ ಕಾರ್ಡ್ ಪ್ರಕಾರ SSP ಅಥವಾ DAP ಹಾಕಿ."],
  k: ["Add MOP (potash) as per soil card.","मिट्टी कार्ड के अनुसार MOP (पोटाश) दें।","ಮಣ್ಣಿನ ಕಾರ್ಡ್ ಪ್ರಕಾರ MOP (ಪೊಟ್ಯಾಶ್) ಹಾಕಿ."],
  oc: ["Add compost or FYM and leave crop residue in the field.","कम्पोस्ट या गोबर खाद डालें और फसल अवशेष खेत में रखें।","ಕಂಪೋಸ್ಟ್ ಅಥವಾ ಕೊಟ್ಟಿಗೆ ಗೊಬ್ಬರ ಹಾಕಿ, ಬೆಳೆ ಅವಶೇಷ ಹೊಲದಲ್ಲೇ ಬಿಡಿ."],
  ac: ["Soil is acidic: apply lime as advised by your soil test.","मिट्टी अम्लीय है: जाँच के अनुसार चूना डालें।","ಮಣ್ಣು ಆಮ್ಲೀಯ: ಪರೀಕ್ಷೆಯ ಸಲಹೆಯಂತೆ ಸುಣ್ಣ ಹಾಕಿ."],
  al: ["Soil is alkaline: add organic matter; gypsum if advised.","मिट्टी क्षारीय है: जैविक खाद डालें; सलाह पर जिप्सम दें।","ಮಣ್ಣು ಕ್ಷಾರೀಯ: ಸಾವಯವ ಗೊಬ್ಬರ ಹಾಕಿ; ಸಲಹೆಯಂತೆ ಜಿಪ್ಸಂ."],
};
