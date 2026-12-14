// Provisional SPI drought index for Sindhanur (Phase 3 Step 5).
// The backend (GET /api/drought/spi) serves values that were calculated
// OFFLINE from IMD gridded rainfall. This file only checks the response and
// offers small helpers for the page. It never changes, fills in or smooths a
// value: a month without an SPI stays null and is drawn as a gap.
//
// SPI is a statistical index of PAST rainfall - not a machine-learning
// prediction and not a forecast. Nothing here produces alerts.
import { apiRequest } from "../api.js";

export const DROUGHT_PATH = "/api/drought/spi";
export const SCALES = [1, 3, 6];
export const DROUGHT_THRESHOLD = -1; // McKee: SPI <= -1 is "moderate drought" or worse

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v) => (typeof v === "string" ? v : "");

export function normalizeDroughtIndex(json) {
  if (!json || !Array.isArray(json.series) || json.series.length === 0) {
    throw new Error("Drought index response has no data");
  }
  // Refuse anything that is not explicitly marked provisional and unvalidated:
  // the page must never show these values as validated results.
  if (!str(json.status).startsWith("PROVISIONAL") || json.validated !== false || json.forFarmerWarnings !== false) {
    throw new Error("Drought index response is not marked provisional");
  }
  const loc = json.location || {};
  const ds = json.dataset || {};
  const cov = json.coverage || {};
  const series = json.series
    .filter((m) => /^\d{4}-\d{2}$/.test(str(m?.month)))
    .map((m) => ({
      month: m.month,
      year: Number(m.month.slice(0, 4)),
      rain: num(m.rainMm),
      spi: { 1: num(m.spi1), 3: num(m.spi3), 6: num(m.spi6) },
      category: { 1: str(m.category1), 3: str(m.category3), 6: str(m.category6) },
      companion: { 1: num(m.companion1), 3: num(m.companion3), 6: num(m.companion6) },
      agreement: { 1: str(m.agreement1), 3: str(m.agreement3), 6: str(m.agreement6) },
      suspect: m.suspect === true,
      notes: str(m.notes),
    }));
  if (series.length === 0) throw new Error("Drought index response has no data");
  return {
    status: str(json.status),
    method: str(json.method),
    location: { taluk: str(loc.taluk), district: str(loc.district), state: str(loc.state) },
    dataset: {
      name: str(ds.name), source: str(ds.source), citation: str(ds.citation),
      primarySeries: str(ds.primarySeries), companionSeries: str(ds.companionSeries), baseline: str(ds.baseline),
    },
    coverage: {
      firstMonth: str(cov.firstMonth) || series[0].month,
      lastMonth: str(cov.lastMonth) || series[series.length - 1].month,
      lastObservationDate: str(cov.lastObservationDate) || null,
      completeMonths: num(cov.completeMonths),
      incompleteMonths: num(cov.incompleteMonths) ?? 0,
    },
    monthsWithValues: json.monthsWithValues || {},
    flaggedYears: Array.isArray(json.flaggedYears)
      ? json.flaggedYears.filter((f) => Number.isInteger(f?.year)).map((f) => ({ year: f.year, reason: str(f.reason) }))
      : [],
    warnings: Array.isArray(json.warnings) ? json.warnings.filter((w) => typeof w === "string") : [],
    series,
  };
}

export async function fetchDroughtIndex(token, signal) {
  return normalizeDroughtIndex(await apiRequest(DROUGHT_PATH, { token, signal }));
}

export const isUncertain = (m, k) => m.agreement[k].startsWith("UNCERTAIN");

export function yearsOf(series) {
  return [...new Set(series.map((m) => m.year))];
}

export function inRange(series, fromYear, toYear) {
  return series.filter((m) => m.year >= fromYear && m.year <= toYear);
}

// Runs of consecutive months with SPI-k <= -1 (moderate drought or worse).
// A missing value ends a run, because we do not know what happened that month.
export function droughtPeriods(months, k) {
  const periods = [];
  let cur = null;
  for (const m of months) {
    const v = m.spi[k];
    if (v != null && v <= DROUGHT_THRESHOLD) {
      if (!cur) {
        cur = { start: m.month, end: m.month, months: 0, min: v, minMonth: m.month, category: m.category[k], uncertain: false, suspect: false };
        periods.push(cur);
      }
      cur.end = m.month;
      cur.months += 1;
      if (v < cur.min) Object.assign(cur, { min: v, minMonth: m.month, category: m.category[k] });
      cur.uncertain ||= isUncertain(m, k);
      cur.suspect ||= m.suspect;
    } else {
      cur = null;
    }
  }
  return periods;
}

// "2002-07" -> "Jul 2002" in the user's language.
export function monthLabel(month, locale) {
  const [y, m] = month.split("-").map(Number);
  try {
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
  } catch {
    return month;
  }
}
