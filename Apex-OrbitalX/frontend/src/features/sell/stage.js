// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "sell",
  label: "Sell",
  icon: "coins",
  about: "Work out your costs and prepare to sell.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["profit", "schemes"],
  planned: [
    "Real market prices from Agmarknet, not example prices.",
    "A record of what you sold and at what price.",
  ],
  load: () => import("./Page.jsx"),
};
