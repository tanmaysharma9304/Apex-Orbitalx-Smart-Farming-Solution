// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "sow",
  label: "Sow & Plant",
  icon: "sprout",
  about: "Plan when to sow and keep a record of what you planted.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["handbook", "weather", "growth"],
  planned: [
    "Official sowing dates for Wheat and Sugarcane.",
  ],
  load: () => import("./Page.jsx"),
};
