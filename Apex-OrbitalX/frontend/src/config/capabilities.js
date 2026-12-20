// The eleven things Apex OrbitalX is meant to do, with what works today.
//   ready - works with real data or the farmer's own records
//   part  - some of it works; `missing` names what is not connected
//   soon  - a preview only
// Change a status only when the feature itself has changed.
export const STATUS = {
  ready: ["Working", "Good"],
  part: ["Partly working", "Fair"],
  soon: ["Coming Soon", "Medium"],
};

// group = a key of NAV_SECTIONS in navigation.js, or "journey".
export const CAPABILITIES = [
  { id: "lifecycle", group: "journey", name: "Crop Journey, step by step", status: "ready",
    has: "Eight steps from choosing a crop to selling it.", pages: ["choose-crop", "monitor", "sell"] },
  { id: "satellite", group: "monitor", name: "Satellite Data", status: "part",
    has: "Your fields on a sketch, and links to real images.", missing: "Satellite images inside the app.", pages: ["satellite"] },
  { id: "ground", group: "monitor", name: "Ground Information", status: "part",
    has: "Your fields, soil wetness, notes and photos with a place.", missing: "Saving to your account, and soil sensors.", pages: ["fields", "soil"] },
  { id: "monitoring", group: "monitor", name: "Crop Monitoring", status: "part",
    has: "Growth stage, your notes and weather risk for every field.", missing: "Satellite image dates and crop health.", pages: ["monitoring", "growth"] },
  { id: "disaster", group: "monitor", name: "Weather Risk and Disasters", status: "part",
    has: "A live forecast, estimated risks and links to official warnings.", missing: "Official warnings and river levels inside the app.", pages: ["hazards", "weather"] },
  { id: "elephant", group: "monitor", name: "Elephant Alerts", status: "part",
    has: "Safety advice, helplines and your own notes.", missing: "Live elephant alerts.", pages: ["wildlife"] },
  { id: "historical", group: "insight", name: "Past Farm Data", status: "part",
    has: "Past rain, district crop yields and your own records by year.", missing: "Past satellite greenness.", pages: ["history", "drought"] },
  { id: "ai", group: "insight", name: "AI Predictions", status: "soon",
    has: "A preview of what is planned.", missing: "Enough real harvest records to train and test a model.", pages: ["ai"] },
  { id: "market", group: "money", name: "Market Information", status: "part",
    has: "A place to note and compare the prices you were told.", missing: "Daily market prices.", pages: ["market", "profit"] },
  { id: "banking", group: "money", name: "Loans and Banking", status: "part",
    has: "A loan calculator, a season budget and information about farm loans.", missing: "Any link to a bank.", pages: ["finance"] },
  { id: "schemes", group: "money", name: "Government Schemes", status: "part",
    has: "Scheme information with official links and offices that help.", missing: "Applying or tracking an application inside the app.", pages: ["schemes"] },
];
