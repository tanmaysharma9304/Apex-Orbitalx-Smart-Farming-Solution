// Weather risk ESTIMATED from the Open-Meteo forecast (pure functions, no UI).
// Thresholds are ported from the original dashboard's wxRisks().
// These are NOT official warnings - the UI must say so and link to IMD/KSNDMC.

export const LEVEL_RANK = { Low: 0, Medium: 1, High: 2 };
const level = (high, medium) => (high ? "High" : medium ? "Medium" : "Low");

// Monsoon months (June-October): a dry forecast is a real concern then.
// In the dry season (November-May) little rain is normal, so a dry
// forecast is capped at Medium instead of raising a High alert every winter.
export const isMonsoonMonth = (month) => month >= 6 && month <= 10;

// WMO weather code + rain amount -> icon type (same rule as the original).
export function weatherKind(code, rainMm) {
  const mm = rainMm ?? 0;
  if (code != null && code >= 95) return "storm";
  if (mm >= 15) return "rain";
  if (mm >= 2 || (code != null && code >= 3)) return "part";
  return "sun";
}

// WMO code -> short English description (used as a translation key).
export function describeWeather(code) {
  if (code == null) return "Unknown";
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

const sum = (values) => values.reduce((a, v) => a + (v ?? 0), 0);

/**
 * days: parsed forecast days (see openMeteo.normalizeForecast), first = today.
 * Returns four risks, each {id, level, value, unit, windowDays}.
 */
export function assessRisks(days, today = new Date()) {
  if (!Array.isArray(days) || days.length === 0) return [];
  const window16 = days.slice(0, 16);
  const rainTotal = sum(window16.map((d) => d.rain));

  let max3 = 0;
  for (let i = 0; i < window16.length; i++) {
    max3 = Math.max(max3, sum(window16.slice(i, i + 3).map((d) => d.rain)));
  }
  const temps = window16.map((d) => d.tMax).filter((t) => t != null);
  const tMax = temps.length ? Math.max(...temps) : null;
  const stormDays = days.slice(0, 7).filter((d) => d.code != null && d.code >= 95).length;

  let dryLevel = level(rainTotal < 10, rainTotal < 25);
  const monsoon = isMonsoonMonth(today.getMonth() + 1);
  if (!monsoon && dryLevel === "High") dryLevel = "Medium";

  return [
    { id: "dry", level: dryLevel, value: rainTotal, unit: "mm", windowDays: window16.length, monsoon },
    { id: "flood", level: level(max3 >= 100, max3 >= 50), value: max3, unit: "mm", windowDays: 3 },
    { id: "heat", level: tMax == null ? "Low" : level(tMax >= 40, tMax >= 37), value: tMax, unit: "°C", windowDays: window16.length },
    { id: "storm", level: level(stormDays >= 2, stormDays >= 1), value: stormDays, unit: "days", windowDays: Math.min(7, days.length) },
  ];
}

// Highest level first; ties keep the original order.
export function sortByLevel(risks) {
  return [...risks].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
}

// Risk for ONE day, for the hazard tabs under the day buttons.
export function dayRisk(hazard, day, allRisks) {
  if (!day) return "Low";
  const rain = day.rain ?? 0;
  switch (hazard) {
    case "dry":
      return allRisks.find((r) => r.id === "dry")?.level ?? "Low";
    case "flood":
      return level(rain >= 100, rain >= 50);
    case "heat":
      return day.tMax == null ? "Low" : level(day.tMax >= 40, day.tMax >= 37);
    case "storm":
      return level(day.code != null && day.code >= 95, (day.rainChance ?? 0) >= 70 && rain >= 15);
    default:
      return "Low";
  }
}

// Days that reach Medium or High by themselves: [{ day, hazards: [{id, level}] }].
// A dry spell is about many days together, so it is not listed here.
export const watchDays = (days) =>
  (days || [])
    .map((day) => ({
      day,
      hazards: ["flood", "heat", "storm"].map((id) => ({ id, level: dayRisk(id, day, []) })).filter((h) => h.level !== "Low"),
    }))
    .filter((d) => d.hazards.length > 0);

// Total rain expected over the next `n` days (for advisories).
export const rainNextDays = (days, n) => sum((days || []).slice(0, n).map((d) => d.rain));
