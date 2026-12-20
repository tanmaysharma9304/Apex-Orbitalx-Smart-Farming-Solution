// Seasonal rain totals from the monthly IMD rainfall that the drought index
// already uses (GET /api/drought/spi). Only adding up: a season with a missing
// month has no total, and years the data check marked as doubtful stay marked.

// IMD's four seasons. All months of a season are in one calendar year.
export const SEASONS = [
  { id: "monsoon", label: "Monsoon (Jun–Sep)", months: [6, 7, 8, 9] },
  { id: "post", label: "After monsoon (Oct–Dec)", months: [10, 11, 12] },
  { id: "winter", label: "Winter (Jan–Feb)", months: [1, 2] },
  { id: "summer", label: "Summer (Mar–May)", months: [3, 4, 5] },
];

const monthOf = (m) => Number(m.month.slice(5));

export function seasonTotals(series, seasonId) {
  const { months } = SEASONS.find((s) => s.id === seasonId);
  const years = [...new Set(series.map((m) => m.year))];
  return years.map((year) => {
    const found = series.filter((m) => m.year === year && months.includes(monthOf(m)));
    const complete = found.length === months.length && found.every((m) => m.rain != null);
    return { year, total: complete ? found.reduce((s, m) => s + m.rain, 0) : null, suspect: found.some((m) => m.suspect) };
  });
}

// Mean of the complete, unmarked years, or null.
export function averageOf(totals) {
  const good = totals.filter((y) => y.total != null && !y.suspect);
  return good.length ? { mean: good.reduce((s, y) => s + y.total, 0) / good.length, years: good.length } : null;
}

// Twelve rows comparing two years. Missing months stay null.
export function compareYears(series, a, b) {
  const rain = (year, month) => series.find((m) => m.year === year && monthOf(m) === month)?.rain ?? null;
  return Array.from({ length: 12 }, (_, i) => ({ month: i + 1, a: rain(a, i + 1), b: rain(b, i + 1) }));
}
