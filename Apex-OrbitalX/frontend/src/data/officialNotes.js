// Short facts from the official district plan, with page numbers.
// Land, sowing and canal water: analysis/crop_reference_raichur.csv. Harvest:
// read from the plan itself (data/raw/crop-guidance). The plan is for Raichur
// DISTRICT and was never checked for Sindhanur. It does not cover Wheat or
// Sugarcane, so those crops have no notes: do not fill the gap with a guess.
export const OFFICIAL_SOURCE = {
  name: "Agriculture Contingency Plan, Raichur district (ICAR-CRIDA and UAS Raichur, 2011)",
  url: "https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20(Pdf)/UAS,%20Raichur/KA10-Raichur%203.2.2011.pdf",
};

// crop id -> topic -> [text, page]
export const OFFICIAL_NOTES = {
  Paddy: {
    choose: [
      ["Usual crop orders under canals: paddy then paddy, paddy then Bengal gram, or paddy then groundnut.", 28],
      ["The plan lists Kharif paddy only as an irrigated crop, not a rain-fed one.", 7],
    ],
    land: [
      ["In canal-irrigated areas, crops are grown in all seasons and on all types of soil.", 28],
      ["Usual crop orders under canals: paddy then paddy, paddy then Bengal gram, or paddy then groundnut.", 28],
    ],
    sow: [
      ["Irrigated Kharif paddy is normally sown from the 1st to the 4th week of June.", 7],
      ["The plan lists Kharif paddy only as an irrigated crop, not a rain-fed one.", 7],
    ],
    // The plan also says "additional 20 % nitrogen" for late canal water. Left
    // out: it gives no normal dose, so "20 % more" means nothing by itself.
    water: [
      ["When canal water is limited: irrigate paddy when the soil shows hairline cracks.", 28],
      ["When canal water comes late: use short-duration paddy varieties and seedlings 35 to 40 days old, with 4 to 5 seedlings in each hill.", 28],
    ],
    harvest: [
      ["Heavy rain with strong wind on a ripe crop: drain the extra water, harvest the crop and dry it.", 31],
      ["After harvest in wet weather: dry and store the paddy properly.", 31],
    ],
  },
};

export const officialNotes = (crop, topic) => OFFICIAL_NOTES[crop]?.[topic] ?? [];
