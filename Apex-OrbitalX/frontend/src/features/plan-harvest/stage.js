// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "plan-harvest",
  label: "Plan Harvest",
  icon: "cal",
  about: "See when your crop should be ready and prepare for harvest.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["growth", { page: "overview", label: "Historical yield (district average)" }, "weather"],
  planned: [
    "A yield estimate for your own field, once it can be checked against real harvests.",
  ],
  load: () => import("./Page.jsx"),
};
