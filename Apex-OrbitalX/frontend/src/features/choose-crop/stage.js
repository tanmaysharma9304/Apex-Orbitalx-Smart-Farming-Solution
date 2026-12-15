// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "choose-crop",
  label: "Choose Crop",
  icon: "leaf",
  about: "Look at the crops grown here before you decide what to sow.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["crops", "handbook", "weather"],
  planned: [
    "Compare Paddy, Wheat and Sugarcane side by side, without ranking them.",
    "Crop suitability for your own field, once it can be checked against real field data.",
  ],
  load: () => import("./Page.jsx"),
};
