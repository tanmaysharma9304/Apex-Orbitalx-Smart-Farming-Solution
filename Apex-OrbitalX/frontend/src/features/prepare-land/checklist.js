// A planning list: what to arrange before sowing. It gives no ploughing depth,
// dose or date, because we have no checked source for those. Some lines depend
// on the farmer's saved resources. The id changes with the text, so a tick
// never moves to a different job.
const WATER = {
  canal: "Find out when canal water will be released.",
  borewell: "Check that the borewell pump and pipes work.",
  both: "Find out when canal water will be released, and check the borewell pump.",
  rain: "Look at the rain forecast before you plan field work.",
};
const MACHINES = {
  own: "Check that your tractor and tools work.",
  hire: "Book the tractor and tools you hire.",
  none: "Find out where you can hire a tractor or tools.",
};
const MANURE = {
  enough: "Plan which part of the field gets your compost or manure.",
  some: "Find out where you can get more compost or manure.",
  none: "Find out where you can get compost or manure.",
};
const SEED = {
  Paddy: "Arrange seed, and a place for the nursery if you will transplant.",
  Wheat: "Arrange seed for sowing.",
  Sugarcane: "Arrange healthy cane pieces (setts) or seedlings.",
};

export function buildChecklist({ crop, resources, hasSoilTest }) {
  const r = resources || {};
  const choose = (name, options, value, fallback) =>
    options[value] ? { id: `${name}-${value}`, text: options[value] } : { id: name, text: fallback };

  const list = [
    { id: "walk", text: "Walk your field and note low spots, weeds and leftover crop." },
    hasSoilTest
      ? { id: "card", text: "Keep your Soil Health Card ready when you buy fertilizer." }
      : { id: "test", text: "Ask about a soil test before you buy fertilizer." },
    choose("water", WATER, r.water, "Check that you will have water when you need it."),
    { id: "drain", text: "Clear field channels and outlets before heavy rain." },
    choose("machines", MACHINES, r.machines, "Arrange a tractor and tools."),
    choose("manure", MANURE, r.manure, "Arrange compost or manure."),
  ];
  if (r.workers === "hired" || r.workers === "both") {
    list.push({ id: "workers", text: "Agree the work days with your workers." });
  }
  list.push(
    { id: "seed", text: SEED[crop] },
    { id: "ask", text: "Ask your Raitha Samparka Kendra how to plough and level the land for this crop." },
  );
  return list;
}
