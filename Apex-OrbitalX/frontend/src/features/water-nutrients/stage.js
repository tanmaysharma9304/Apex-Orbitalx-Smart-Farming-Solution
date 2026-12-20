// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "water-nutrients",
  label: "Water & Nutrients",
  icon: "drop",
  about: "See rain and watering guidance, and record what you give your field.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["today", "advisory", "soil"],
  planned: [
    "An irrigation schedule for your saved fields.",
    "Fertilizer doses worked out from your own soil test.",
  ],
  load: () => import("./Page.jsx"),
};
