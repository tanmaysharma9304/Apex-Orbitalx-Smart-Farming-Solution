// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "choose-crop",
  label: "Choose Crop",
  icon: "leaf",
  about: "Compare the crops before you decide what to sow.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["crops", "history", { page: "overview", label: "Historical yield (district average)" }, "profit", "handbook"],
  planned: [
    "Crop suitability for your own field, once it can be checked against real field data.",
  ],
  load: () => import("./Page.jsx"),
};
