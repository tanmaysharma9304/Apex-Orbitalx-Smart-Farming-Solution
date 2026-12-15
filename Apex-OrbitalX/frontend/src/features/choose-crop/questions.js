// Questions to settle before choosing a crop. They ask, they do not answer:
// the app has no checked data to say which crop suits a field.
const WATER = {
  canal: "Ask the irrigation office when canal water will start and stop.",
  borewell: "Check that your borewell gives enough water until harvest.",
  both: "Ask when canal water will start and stop, and check your borewell.",
  rain: "You have only rain water. Ask your Raitha Samparka Kendra if this crop can grow without irrigation.",
};

export function cropQuestions(crop, resources) {
  const water = resources?.water;
  return [
    WATER[water]
      ? { id: `water-${water}`, text: WATER[water] }
      : { id: "water", text: "Check that you will have enough water until harvest." },
    crop === "Sugarcane"
      ? { id: "time", text: "Check that you can keep the land under one crop for about a year." }
      : { id: "time", text: "Check that the crop will be harvested before your next crop must be sown." },
    { id: "seed", text: crop === "Sugarcane" ? "Find out where you can get healthy cane pieces for planting." : "Find out where you can get certified seed." },
    { id: "cost", text: "Add up your costs in the Profit Calculator." },
    { id: "buyer", text: crop === "Sugarcane" ? "Ask a sugar mill if it will take your cane." : "Find out who will buy the crop and where." },
    { id: "soil", text: "Ask your Raitha Samparka Kendra if this crop suits your soil." },
  ];
}
