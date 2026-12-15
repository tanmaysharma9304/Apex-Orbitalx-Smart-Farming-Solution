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
    "How dry your crop should be before you store it, once we have a checked official guide.",
  ],
  load: () => import("./Page.jsx"),
};
