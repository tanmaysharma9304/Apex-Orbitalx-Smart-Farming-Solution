// Display formatting shared by the dashboard. Missing values show "–".

export function formatTemp(celsius, units = "C") {
  if (celsius == null) return "–";
  return units === "F" ? `${Math.round((celsius * 9) / 5 + 32)}°F` : `${Math.round(celsius)}°C`;
}

export function formatMm(mm) {
  if (mm == null) return "–";
  return `${mm < 10 ? mm.toFixed(1) : Math.round(mm)} mm`;
}

export function formatPercent(value) {
  return value == null ? "–" : `${Math.round(value)}%`;
}

export function formatWind(kmh) {
  return kmh == null ? "–" : `${Math.round(kmh)} km/h`;
}

export function formatINR(amount) {
  if (amount == null) return "–";
  return "₹" + Math.round(amount).toLocaleString("en-IN");
}

// "2026-12-14" -> local Date (no UTC shift)
export function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(date, locale = "en-IN", options = { day: "numeric", month: "short" }) {
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", options).format(date);
  }
}

export function formatTime(date, locale = "en-IN") {
  return formatDate(date, locale, { hour: "2-digit", minute: "2-digit" });
}

// Day button label: weekday for the first week, then "15 Dec".
export function dayLabel(iso, index, locale = "en-IN") {
  const date = parseISODate(iso);
  return index < 7
    ? formatDate(date, locale, { weekday: "short" })
    : formatDate(date, locale, { day: "numeric", month: "short" });
}

export function monthName(month, locale = "en-IN") {
  return formatDate(new Date(2000, month - 1, 1), locale, { month: "short" });
}

// { year: 2027, month: 6 } -> "June 2027"
export function monthYear({ year, month }, locale = "en-IN") {
  return formatDate(new Date(year, month - 1, 1), locale, { month: "long", year: "numeric" });
}

// A ref for a chart that scrolls sideways on phones: start at the newest data.
export const showNewest = (el) => {
  if (el) el.scrollLeft = el.scrollWidth;
};

// local Date or time -> "2026-12-14" (no UTC shift)
export function toISODate(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
