// Texts are [English, Hindi, Kannada], copied from reference/existing-frontend.html.
// GENERAL GUIDANCE only: confirm with your Raitha Samparka Kendra or UAS Raichur.

export const HANDBOOK_SECTIONS = [
  ["When & how to sow","कब और कैसे बोएँ","ಯಾವಾಗ ಮತ್ತು ಹೇಗೆ ಬಿತ್ತಬೇಕು"],
  ["Watering","सिंचाई","ನೀರಾವರಿ"],
  ["Care & harvest","देखभाल और कटाई","ಆರೈಕೆ ಮತ್ತು ಕೊಯ್ಲು"],
];

// crop id -> [names, sowing, watering, care & harvest]
export const HANDBOOK = {
  Paddy: [
    ["Paddy","धान","ಭತ್ತ"],
    ["Kharif: raise nursery in June, transplant 25–30 day seedlings in July. Seed: 20–25 kg per acre.","खरीफ: जून में नर्सरी डालें, 25–30 दिन की पौध जुलाई में रोपें। बीज: 20–25 किलो प्रति एकड़।","ಮುಂಗಾರು: ಜೂನ್‌ನಲ್ಲಿ ಪಾತಿ ಹಾಕಿ, 25–30 ದಿನದ ಸಸಿಗಳನ್ನು ಜುಲೈನಲ್ಲಿ ನಾಟಿ ಮಾಡಿ. ಬೀಜ: ಎಕರೆಗೆ 20–25 ಕೆ.ಜಿ."],
    ["Keep 2–5 cm standing water until flowering. Drain the field 10 days before harvest.","फूल आने तक 2–5 सेमी पानी खड़ा रखें। कटाई से 10 दिन पहले पानी निकाल दें।","ಹೂ ಬಿಡುವವರೆಗೆ 2–5 ಸೆಂ.ಮೀ. ನೀರು ನಿಲ್ಲಿಸಿ. ಕೊಯ್ಲಿಗೆ 10 ದಿನ ಮೊದಲು ನೀರು ಬಸಿಯಿರಿ."],
    ["Apply urea in 2–3 splits. Weed at 20 and 40 days. Harvest at 120–140 days when 80% grains turn golden.","यूरिया 2–3 बार में दें। 20 और 40 दिन पर निराई करें। 120–140 दिन में 80% दाने सुनहरे होने पर काटें।","ಯೂರಿಯಾವನ್ನು 2–3 ಕಂತುಗಳಲ್ಲಿ ಹಾಕಿ. 20 ಮತ್ತು 40 ದಿನಕ್ಕೆ ಕಳೆ ತೆಗೆಯಿರಿ. 120–140 ದಿನಕ್ಕೆ 80% ಕಾಳು ಹೊನ್ನಿನ ಬಣ್ಣಕ್ಕೆ ಬಂದಾಗ ಕೊಯ್ಲು ಮಾಡಿ."],
  ],
  Wheat: [
    ["Wheat","गेहूं","ಗೋಧಿ"],
    ["Rabi: sow 1–25 November, 5 cm deep, rows 20 cm apart. Seed: 40 kg per acre.","रबी: 1–25 नवंबर में बोएँ, 5 सेमी गहरा, कतार 20 सेमी दूर। बीज: 40 किलो प्रति एकड़।","ಹಿಂಗಾರು: ನವೆಂಬರ್ 1–25 ರೊಳಗೆ 5 ಸೆಂ.ಮೀ. ಆಳಕ್ಕೆ, 20 ಸೆಂ.ಮೀ. ಸಾಲು ಅಂತರದಲ್ಲಿ ಬಿತ್ತಿ. ಬೀಜ: ಎಕರೆಗೆ 40 ಕೆ.ಜಿ."],
    ["Irrigate 4–6 times: crown root (20–25 days), tillering, flowering and grain filling.","4–6 सिंचाई करें: जड़ बनने (20–25 दिन), कल्ले, फूल और दाना भरने पर।","4–6 ಬಾರಿ ನೀರು ಹಾಯಿಸಿ: ಬೇರು ಹಂತ (20–25 ದಿನ), ಮೊಳಕೆ ಹರಡುವಾಗ, ಹೂ ಮತ್ತು ಕಾಳು ತುಂಬುವಾಗ."],
    ["Half urea at sowing, half after first irrigation. Watch for yellow rust. Harvest at 110–125 days when straw is golden.","आधा यूरिया बुवाई पर, आधा पहली सिंचाई के बाद। पीला रतुआ देखें। 110–125 दिन में भूसा सुनहरा होने पर काटें।","ಅರ್ಧ ಯೂರಿಯಾ ಬಿತ್ತನೆಗೆ, ಉಳಿದರ್ಧ ಮೊದಲ ನೀರಿನ ನಂತರ. ಹಳದಿ ತುಕ್ಕು ರೋಗ ಗಮನಿಸಿ. 110–125 ದಿನಕ್ಕೆ ಹುಲ್ಲು ಹೊನ್ನಿನ ಬಣ್ಣ ಬಂದಾಗ ಕೊಯ್ಲು ಮಾಡಿ."],
  ],
  Sugarcane: [
    ["Sugarcane","गन्ना","ಕಬ್ಬು"],
    ["Plant January–March (adsali: July–August). Use 2–3 budded setts, rows 3–4 ft apart.","जनवरी–मार्च में लगाएँ (अदसाली: जुलाई–अगस्त)। 2–3 आँख वाले टुकड़े, कतार 3–4 फीट दूर।","ಜನವರಿ–ಮಾರ್ಚ್‌ನಲ್ಲಿ ನೆಡಿ (ಅಡಸಾಲಿ: ಜುಲೈ–ಆಗಸ್ಟ್). 2–3 ಕಣ್ಣಿನ ತುಂಡುಗಳು, ಸಾಲಿನ ಅಂತರ 3–4 ಅಡಿ."],
    ["Irrigate every 7–10 days in summer and 15–20 days in winter. Drip irrigation saves water.","गर्मी में 7–10 दिन और सर्दी में 15–20 दिन पर सिंचाई करें। ड्रिप से पानी बचता है।","ಬೇಸಿಗೆಯಲ್ಲಿ 7–10 ದಿನಕ್ಕೊಮ್ಮೆ, ಚಳಿಗಾಲದಲ್ಲಿ 15–20 ದಿನಕ್ಕೊಮ್ಮೆ ನೀರು ಕೊಡಿ. ಹನಿ ನೀರಾವರಿಯಿಂದ ನೀರು ಉಳಿಯುತ್ತದೆ."],
    ["Earth up at 90–120 days and mulch with trash. Watch for red rot. Harvest at 10–12 months.","90–120 दिन पर मिट्टी चढ़ाएँ और पत्तियों की मल्चिंग करें। लाल सड़न देखें। 10–12 महीने में काटें।","90–120 ದಿನಕ್ಕೆ ಬುಡಕ್ಕೆ ಮಣ್ಣು ಏರಿಸಿ, ತರಗು ಮುಚ್ಚಿ. ಕೆಂಪು ಕೊಳೆ ರೋಗ ಗಮನಿಸಿ. 10–12 ತಿಂಗಳಿಗೆ ಕೊಯ್ಲು ಮಾಡಿ."],
  ],
  Maize: [
    ["Maize","मक्का","ಮೆಕ್ಕೆಜೋಳ"],
    ["Kharif: June–July. Rabi: October–November. Seed 8 kg per acre, 60 × 20 cm spacing.","खरीफ: जून–जुलाई। रबी: अक्टूबर–नवंबर। बीज 8 किलो प्रति एकड़, 60 × 20 सेमी दूरी।","ಮುಂಗಾರು: ಜೂನ್–ಜುಲೈ. ಹಿಂಗಾರು: ಅಕ್ಟೋಬರ್–ನವೆಂಬರ್. ಎಕರೆಗೆ 8 ಕೆ.ಜಿ. ಬೀಜ, 60 × 20 ಸೆಂ.ಮೀ. ಅಂತರ."],
    ["Water most at knee-high stage, tasseling and silking. Never allow waterlogging.","घुटने तक ऊँचाई, झंडा और भुट्टा निकलने पर सबसे ज़्यादा पानी दें। जलभराव न होने दें।","ಮೊಣಕಾಲು ಎತ್ತರ, ಹೂ ಮತ್ತು ಹಾಲು ತುಂಬುವ ಹಂತದಲ್ಲಿ ಹೆಚ್ಚು ನೀರು ಕೊಡಿ. ನೀರು ನಿಲ್ಲಲು ಬಿಡಬೇಡಿ."],
    ["Apply urea in splits. Check for fall armyworm. Harvest at 100–115 days when husks dry.","यूरिया किस्तों में दें। फॉल आर्मीवर्म की जाँच करें। 100–115 दिन में छिलका सूखने पर काटें।","ಯೂರಿಯಾವನ್ನು ಕಂತುಗಳಲ್ಲಿ ಹಾಕಿ. ಸೈನಿಕ ಹುಳು ಪರೀಕ್ಷಿಸಿ. 100–115 ದಿನಕ್ಕೆ ತೆನೆ ಹೊದಿಕೆ ಒಣಗಿದಾಗ ಕೊಯ್ಲು ಮಾಡಿ."],
  ],
  Cotton: [
    ["Cotton","कपास","ಹತ್ತಿ"],
    ["Sow June–July with monsoon rain. Spacing 90 × 60 cm; use certified seed.","जून–जुलाई में मानसून की बारिश के साथ बोएँ। दूरी 90 × 60 सेमी; प्रमाणित बीज लें।","ಮುಂಗಾರು ಮಳೆಯೊಂದಿಗೆ ಜೂನ್–ಜುಲೈನಲ್ಲಿ ಬಿತ್ತಿ. 90 × 60 ಸೆಂ.ಮೀ. ಅಂತರ; ಪ್ರಮಾಣೀಕೃತ ಬೀಜ ಬಳಸಿ."],
    ["Water at flowering and boll formation. Stop irrigation when bolls begin to open.","फूल और टिंडे बनते समय पानी दें। टिंडे खुलने लगें तो सिंचाई बंद करें।","ಹೂ ಮತ್ತು ಕಾಯಿ ಕಟ್ಟುವಾಗ ನೀರು ಕೊಡಿ. ಕಾಯಿ ಒಡೆಯಲು ಶುರುವಾದರೆ ನೀರು ನಿಲ್ಲಿಸಿ."],
    ["Scout for pink bollworm and whitefly. Pick dry bolls 3–4 times from 150–180 days.","गुलाबी सुंडी और सफेद मक्खी देखें। 150–180 दिन से सूखे टिंडे 3–4 बार चुनें।","ಗುಲಾಬಿ ಕಾಯಿಕೊರಕ ಮತ್ತು ಬಿಳಿ ನೊಣ ಗಮನಿಸಿ. 150–180 ದಿನದಿಂದ ಒಣ ಕಾಯಿಗಳನ್ನು 3–4 ಬಾರಿ ಬಿಡಿಸಿ."],
  ],
};
