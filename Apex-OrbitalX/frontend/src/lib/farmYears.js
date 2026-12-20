// The farmer's own harvest and sales records added up by year and crop.
import { stockOf } from "./stock.js";

const yearOf = (e) => Number(e.date.slice(0, 4));

// [{ year, crop, harvested, sold, money }], newest year first.
export function farmYears(harvests, sales) {
  const keys = new Set([...harvests, ...sales].map((e) => `${yearOf(e)}|${e.crop}`));
  return [...keys]
    .map((key) => {
      const [year, crop] = key.split("|");
      const mine = (e) => yearOf(e) === Number(year) && e.crop === crop;
      const { harvested, sold, money } = stockOf(harvests.filter(mine), sales.filter(mine));
      return { year: Number(year), crop, harvested, sold, money };
    })
    .sort((a, b) => b.year - a.year || a.crop.localeCompare(b.crop));
}
