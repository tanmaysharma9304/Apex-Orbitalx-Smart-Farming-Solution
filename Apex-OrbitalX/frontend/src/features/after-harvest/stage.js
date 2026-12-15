// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "after-harvest",
  label: "After Harvest",
  icon: "bag",
  about: "Dry, clean, grade and store your harvest safely.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["weather"],
  planned: [
    "Checklists for drying, cleaning, grading and storage.",
    "A record of how much you harvested and stored.",
  ],
  load: () => import("./Page.jsx"),
};
