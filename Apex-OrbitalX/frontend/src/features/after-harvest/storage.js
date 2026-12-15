// Jobs between harvest and sale. General good practice, with no moisture
// numbers, storage times or chemicals: we have no checked source for those.
const GRAIN = [
  { id: "rain", text: "Look at the rain forecast before you dry grain outside." },
  { id: "dry", text: "Dry the grain on a clean sheet or floor, not on bare soil." },
  { id: "ask", text: "Ask your Raitha Samparka Kendra how dry the grain must be before you store it." },
  { id: "clean", text: "Remove straw, stones and dust from the grain." },
  { id: "grade", text: "Keep broken or damaged grain and different varieties apart." },
  { id: "store", text: "Check the store for leaks, rats and insects." },
  { id: "bags", text: "Use clean, dry bags, and keep them off the floor and away from the walls." },
  { id: "label", text: "Write the crop, variety and date on the bags." },
  { id: "look", text: "Look at the stored grain often for damp, insects and mould." },
];
// Cane goes to the mill fresh. It is not dried and stored like grain.
const CANE = [
  { id: "soon", text: "Ask the mill how soon after cutting it wants the cane." },
  { id: "clean", text: "Remove leaves, roots and soil from the cane." },
  { id: "load", text: "Load and send the cane on the day you agreed." },
  { id: "slip", text: "Keep the weight slip from the mill." },
];

export const storageChecklist = (crop) => (crop === "Sugarcane" ? CANE : GRAIN);
