// One list of alerts for the alert centre and Home. Only risks worked out from
// the live forecast are in it; sources that are not connected are in
// NOT_CONNECTED and never produce an alert.
import { dayRisk, sortByLevel } from "./weatherRisk.js";

const GROUP = { dry: "disaster", flood: "disaster", heat: "weather", storm: "weather" };

export const ALERT_TABS = [["all", "All"], ["weather", "Weather"], ["disaster", "Disaster"], ["elephant", "Elephants"]];

export const NOT_CONNECTED = [
  { id: "cyclone", group: "disaster", name: "Cyclone", text: "No cyclone warnings reach this app. Follow IMD." },
  { id: "river", group: "disaster", name: "River and dam floods", text: "Tungabhadra water levels are not connected. Follow the Central Water Commission." },
  { id: "landslide", group: "disaster", name: "Landslide", text: "No landslide warnings reach this app. Follow SACHET." },
];

// [{ id, group, level, risk, from }]  from = first forecast day that reaches a warning level by itself.
export function buildAlerts(risks, days) {
  return sortByLevel(risks).filter((r) => r.level !== "Low").map((risk) => ({
    id: risk.id, group: GROUP[risk.id], level: risk.level, risk,
    from: risk.id === "dry" ? null : (days || []).find((d) => dayRisk(risk.id, d, []) !== "Low")?.date ?? null,
  }));
}
