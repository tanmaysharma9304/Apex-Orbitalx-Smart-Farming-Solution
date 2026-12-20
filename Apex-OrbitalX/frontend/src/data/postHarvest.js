// After-harvest steps. GENERAL GUIDANCE. The two moisture limits are the
// storage limits in the NIPHM guide; everything else is common practice.
export const MOISTURE_SOURCE = { name: "NIPHM", href: "https://www.niphm.gov.in/Education/msp.pdf" };

export const POST_STEPS = [
  { id: "handle", icon: "bag", title: "Harvest handling" },
  { id: "clean", icon: "check", title: "Cleaning and grading" },
  { id: "dry", icon: "cloud", title: "Drying" },
  { id: "store", icon: "layers", title: "Storage" },
  { id: "process", icon: "gear", title: "Processing" },
  { id: "value", icon: "coins", title: "Value addition" },
  { id: "sell", icon: "bank", title: "Getting ready to sell" },
];

const GRAIN = {
  clean: ["Remove straw, stones, dust and broken grain.", "Keep damaged or wet grain apart.", "Keep different varieties in different bags."],
  store: ["Use clean, dry bags. Dry old bags in the sun first.", "Keep bags off the floor and away from walls.", "Check every two weeks for insects, rats and damp."],
};

// crop -> step id -> [texts]. A missing step does not apply to that crop.
export const POST_HARVEST = {
  Paddy: {
    handle: ["Cut when most grains are golden, on a dry day.", "Thresh soon after cutting. Do not leave wet heaps.", "Use a clean sheet so that grain does not touch the soil."],
    clean: GRAIN.clean,
    dry: ["Spread thin on a clean sheet and turn it often.", "Cover it at night and before rain.", "For safe storage, paddy moisture should be 14% or less. Ask the mill or market to test it."],
    store: GRAIN.store,
    process: ["Rice mills remove the husk and bran.", "Very dry or badly dried paddy breaks more in the mill."],
    value: ["Cleaned rice, parboiled rice, flattened rice (avalakki) and puffed rice can sell for more than paddy.", "Straw can be sold as cattle feed. Do not burn it."],
    sell: ["Compare two or more buyers on the same day.", "Ask how they test moisture and what they cut for it.", "Carry your bank details and land papers for government purchase."],
  },
  Wheat: {
    handle: ["Harvest when the straw is golden and the grain is hard.", "Harvest early in the day to lose less grain.", "Thresh on a clean, dry floor or sheet."],
    clean: GRAIN.clean,
    dry: ["Dry thin layers in the sun and turn them often.", "Cover the grain at night and before rain.", "For safe storage, wheat moisture should be 12% or less. Ask the market to test it."],
    store: GRAIN.store,
    process: ["Flour mills grind clean, dry wheat."],
    value: ["Flour, broken wheat (dalia) and semolina (rava) can sell for more than grain."],
    sell: ["Compare market traders, flour mills and local buyers.", "Ask how they weigh and grade the grain.", "Carry your bank details and land papers for government purchase."],
  },
  Sugarcane: {
    handle: ["Agree the cutting date with the mill first.", "Cut close to the ground. The lowest part has the most sugar.", "Send the cane to the mill as soon as you can. Cut cane loses sugar every day."],
    clean: ["Remove leaves, roots, soil and the green top."],
    store: ["Do not store cut cane. If you must wait, keep it in the shade and cover it."],
    process: ["Mills make sugar. Small units make jaggery."],
    value: ["Jaggery, jaggery powder and fresh juice can bring extra income.", "Dry leaves can cover the soil for the next crop."],
    sell: ["Keep the mill agreement and every weighing slip.", "Ask when the mill will pay.", "Compare with the government price (FRP) for the season."],
  },
};
