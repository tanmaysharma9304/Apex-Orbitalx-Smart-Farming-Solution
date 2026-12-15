// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "prepare-land",
  label: "Prepare Land",
  icon: "layers",
  about: "Check your soil and get the field ready before sowing.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["soil", "handbook"],
  planned: [
    "Soil preparation notes from an official source.",
  ],
  load: () => import("./Page.jsx"),
};
