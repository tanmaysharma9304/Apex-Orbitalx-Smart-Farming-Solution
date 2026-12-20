// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "monitor",
  label: "Monitor Crop",
  icon: "sat",
  about: "Follow your crop's growth and the weather risks around it.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["monitoring", "fields", "growth", "hazards", "advisory"],
  planned: [
    "Satellite crop health, once real satellite data is connected.",
  ],
  load: () => import("./Page.jsx"),
};
