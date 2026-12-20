// Texts are [English, Hindi, Kannada], copied from reference/existing-frontend.html.
// Details change: farmers must verify on the official website before applying.

// What each scheme helps with: [id, English label, [scheme names]].
export const SCHEME_NEEDS = [
  ["income", "Income support", ["PM-KISAN"]],
  ["insurance", "Crop insurance", ["PMFBY (Crop Insurance)"]],
  ["credit", "Loans", ["Kisan Credit Card"]],
  ["soil", "Soil test", ["Soil Health Card"]],
  ["water", "Water and solar pumps", ["PM-KUSUM"]],
];

// General steps. Nothing is submitted from this app.
export const APPLY_STEPS = [
  { id: "rules", text: "Read who can apply and the last date on the official website." },
  { id: "fid", text: "Ask at the Raitha Samparka Kendra if you need a FRUITS farmer number (FID)." },
  { id: "papers", text: "Keep ready: identity card, bank passbook, land or lease papers and mobile number." },
  { id: "apply", text: "Apply on the official website or at the office. Do not pay an agent for a free form." },
  { id: "receipt", text: "Keep the receipt or application number and ask when to check again." },
];

export const INSTITUTIONS = [
  { href: "tel:18001801551", name: "1800-180-1551", what: "Kisan Call Centre: free farm advice by phone" },
  { href: "https://www.myscheme.gov.in/", name: "myScheme", what: "Find more government schemes that fit you" },
  { href: "https://fruits.karnataka.gov.in/", name: "FRUITS", what: "Karnataka farmer registration" },
  { href: "https://kkisan.karnataka.gov.in/", name: "K-KISAN", what: "Karnataka agriculture scheme services" },
  { href: "https://raitamitra.karnataka.gov.in/", name: "Raitamitra", what: "Karnataka Department of Agriculture" },
  { href: "https://uasraichur.karnataka.gov.in/", name: "UAS Raichur", what: "Agricultural university for this region" },
];

// [name, official URL, [benefit en/hi/kn], [who can apply en/hi/kn]]
export const SCHEMES = [
  ["PM-KISAN","https://pmkisan.gov.in/",["₹6,000 per year in 3 instalments, paid directly to your bank account.","₹6,000 प्रति वर्ष, 3 किस्तों में सीधे बैंक खाते में।","ವರ್ಷಕ್ಕೆ ₹6,000, 3 ಕಂತುಗಳಲ್ಲಿ ನೇರವಾಗಿ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ."],["Landholding farmer families. Some groups, such as income-tax payers, are excluded.","भूमिधारक किसान परिवार। आयकरदाता जैसे कुछ वर्ग बाहर हैं।","ಭೂಮಿ ಹೊಂದಿರುವ ರೈತ ಕುಟುಂಬಗಳು. ಆದಾಯ ತೆರಿಗೆ ಪಾವತಿದಾರರಂತಹ ಕೆಲವರು ಹೊರಗೆ."]],
  ["PMFBY (Crop Insurance)","https://pmfby.gov.in/",["Insurance for crop loss from drought, flood, pests and disease at a low farmer premium.","सूखा, बाढ़, कीट और रोग से फसल नुकसान का बीमा, किसान का प्रीमियम कम।","ಬರ, ಪ್ರವಾಹ, ಕೀಟ, ರೋಗದಿಂದ ಬೆಳೆ ನಷ್ಟಕ್ಕೆ ಕಡಿಮೆ ಪ್ರೀಮಿಯಂ ವಿಮೆ."],["Farmers growing notified crops in notified areas. Enrol before the cut-off date.","अधिसूचित क्षेत्र में अधिसूचित फसल उगाने वाले किसान। अंतिम तारीख से पहले नामांकन करें।","ಅಧಿಸೂಚಿತ ಪ್ರದೇಶದಲ್ಲಿ ಅಧಿಸೂಚಿತ ಬೆಳೆ ಬೆಳೆಯುವ ರೈತರು. ಕೊನೆಯ ದಿನಾಂಕದ ಮೊದಲು ನೋಂದಾಯಿಸಿ."]],
  ["Soil Health Card","https://soilhealth.dac.gov.in/",["Free soil test and fertilizer advice for your field.","आपके खेत की मुफ़्त मिट्टी जाँच और खाद सलाह।","ನಿಮ್ಮ ಹೊಲಕ್ಕೆ ಉಚಿತ ಮಣ್ಣು ಪರೀಕ್ಷೆ ಮತ್ತು ಗೊಬ್ಬರ ಸಲಹೆ."],["Open to farmers. Apply through your local agriculture office.","किसानों के लिए। स्थानीय कृषि कार्यालय से आवेदन करें।","ರೈತರಿಗೆ ಲಭ್ಯ. ಸ್ಥಳೀಯ ಕೃಷಿ ಕಚೇರಿ ಮೂಲಕ ಅರ್ಜಿ ಹಾಕಿ."]],
  ["Kisan Credit Card","https://www.myscheme.gov.in/",["Short-term farm loans for seeds, fertilizer and other needs.","बीज, खाद और अन्य ज़रूरतों के लिए अल्पकालिक कृषि ऋण।","ಬೀಜ, ಗೊಬ್ಬರ ಮತ್ತು ಇತರ ಅಗತ್ಯಗಳಿಗೆ ಅಲ್ಪಾವಧಿ ಕೃಷಿ ಸಾಲ."],["Farmers, tenant farmers and sharecroppers. Apply at your bank.","किसान, काश्तकार और बटाईदार। अपने बैंक में आवेदन करें।","ರೈತರು, ಹಿಡುವಳಿದಾರರು, ಪಾಲುದಾರರು. ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಹಾಕಿ."]],
  ["PM-KUSUM","https://pmkusum.mnre.gov.in/",["Support for solar irrigation pumps and farm solar power.","सोलर सिंचाई पंप और खेत में सौर ऊर्जा के लिए सहायता।","ಸೌರ ನೀರಾವರಿ ಪಂಪ್ ಮತ್ತು ಹೊಲದಲ್ಲಿ ಸೌರ ವಿದ್ಯುತ್‌ಗೆ ಸಹಾಯ."],["Depends on land, water source and state rules. Check with your state agency.","ज़मीन, पानी के स्रोत और राज्य नियमों पर निर्भर। राज्य एजेंसी से पूछें।","ಭೂಮಿ, ನೀರಿನ ಮೂಲ ಮತ್ತು ರಾಜ್ಯ ನಿಯಮಗಳ ಮೇಲೆ ಅವಲಂಬಿತ. ರಾಜ್ಯ ಸಂಸ್ಥೆಯನ್ನು ಕೇಳಿ."]],
];
