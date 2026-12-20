// Everything the menu and the shared page frame need to know about this stage.
// Do not import from another stage's folder.
export default {
  id: "sell",
  label: "Sell",
  icon: "coins",
  about: "Know your costs, prepare to sell and record your sales.",
  // Pages that already work: a page id, or { page, label } for one part of a page.
  uses: ["market", "profit", "finance", "schemes"],
  planned: [
    "Real market prices from Agmarknet, not example prices.",
  ],
  load: () => import("./Page.jsx"),
};
