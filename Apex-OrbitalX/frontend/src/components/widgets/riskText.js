// Plain-language sentences for each estimated risk (translation keys + values).
// Shared by the Home hazard panel and the notification bell.
import { formatMm, formatTemp } from "../../lib/format";

export function riskSummary(risk, t, units) {
  switch (risk.id) {
    case "dry":
      return t("About {mm} of rain expected in the next {days} days.", { mm: formatMm(risk.value), days: risk.windowDays });
    case "flood":
      return t("Highest 3-day rain total: {mm}.", { mm: formatMm(risk.value) });
    case "heat":
      return t("Hottest day: {temp}.", { temp: formatTemp(risk.value, units) });
    case "storm":
      return t("Thunderstorm days this week: {n}.", { n: risk.value });
    default:
      return "";
  }
}

export function riskAdvice(risk, t) {
  if (risk.level === "Low") return t("No action needed for this risk now.");
  switch (risk.id) {
    case "dry":
      return risk.monsoon
        ? t("Delay rain-fed sowing and save irrigation water.")
        : t("Little rain is normal in this season. Plan irrigation; avoid rain-fed sowing.");
    case "flood":
      return t("Open drainage channels and avoid applying fertilizer before heavy rain.");
    case "heat":
      return t("Irrigate in the evening and avoid field work at midday.");
    case "storm":
      return t("Stay out of open fields during storms; keep pumps and phones away from water.");
    default:
      return "";
  }
}

// Display names (translation keys) for the four hazards.
export const HAZARD_NAMES = {
  dry: "Dry spell",
  flood: "Flood / waterlogging",
  heat: "Heat",
  storm: "Thunderstorm",
};
