// Run from frontend/:  node --test tests/yieldBaseline.test.mjs
// Uses Node's built-in test runner, so no package is needed. Invented numbers, test only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { YIELD_LABEL, fetchYieldBaseline, normalizeYieldBaseline, parseArea } from "../src/lib/yieldBaseline.js";

const season = (over = {}) => ({
  season: "Kharif", observations: 4, firstYear: "2014-15", lastYear: "2017-18", notes: ["n"],
  years: ["2014-15", "2015-16", "2016-17", "2017-18"], yearsWithoutData: [],
  statistics: { mean: 3, median: 2.5, min: 2, max: 5, stdDev: 1 },
  production: { atMean: 30, atMedian: 25, atMin: 20, atMax: 50 }, ...over,
});
const body = (over = {}) => ({
  label: "Raichur district historical proxy — not Sindhanur-specific", method: "m", yieldUnit: "tonnes/hectare",
  productionUnit: "tonnes", area: { value: 10, unit: "hectares", hectares: 10 }, source: {},
  crops: [
    { id: "paddy", name: "Rice (Paddy)", available: true, seasons: [season(), season({ season: "Rabi", observations: 1, statistics: null, production: null })] },
    { id: "wheat", name: "Wheat", available: false, seasons: [] },
  ],
  ...over,
});

test("a valid response keeps its label, numbers and gaps", () => {
  const d = normalizeYieldBaseline(body());
  assert.equal(d.label, YIELD_LABEL);
  assert.equal(d.crops[0].seasons[0].production.atMean, 30);
  assert.deepEqual(d.area, { value: 10, unit: "hectares", hectares: 10 });
  assert.equal(d.crops[0].seasons[0].years.length, 4);
  assert.equal(d.crops[0].seasons[1].statistics, null);
  assert.deepEqual([d.crops[0].available, d.crops[1].available], [true, false]);
});

test("a response without the exact label, or without crops, is refused", () => {
  for (const bad of [null, {}, body({ label: "Sindhanur yield" }), body({ crops: [] })]) {
    assert.throws(() => normalizeYieldBaseline(bad));
  }
});

test("other units are refused, and an area without its hectares is dropped", () => {
  assert.throws(() => normalizeYieldBaseline(body({ yieldUnit: "bales/hectare" })));
  assert.throws(() => normalizeYieldBaseline(body({ productionUnit: "bales" })));
  assert.equal(normalizeYieldBaseline(body({ area: { value: 10, unit: "acres" } })).area, null);
  assert.equal(normalizeYieldBaseline(body({ area: { value: 10, unit: "guntas", hectares: 1 } })).area, null);
});

test("the conversion shown to farmers is the one the backend uses", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const factor = read("../../backend/crop_yield.py").match(/"acres": ([\d.]+)/)[1];
  assert.equal(factor, "0.404685642");
  assert.ok(read("../src/components/widgets/YieldBaselinePanel.jsx").includes(`1 acre = ${factor} hectares`));
});

test("incomplete numbers are dropped, never filled in", () => {
  const broken = season({ statistics: { mean: 3, median: null, min: 2, max: 5, stdDev: 1 } });
  const c = normalizeYieldBaseline(body({ crops: [{ id: "paddy", name: "Rice (Paddy)", available: true, seasons: [broken] }] })).crops[0];
  assert.equal(c.available, false);
  assert.equal(c.seasons[0].statistics, null);
  assert.equal(c.seasons[0].production, null);
});

test("land area is checked, not corrected", () => {
  assert.deepEqual(parseArea(" 2.5 "), { value: 2.5, error: null });
  assert.equal(parseArea("0.5").value, 0.5);
  assert.equal(parseArea("10000").value, 10000);
  for (const empty of ["", "   ", null, undefined]) assert.equal(parseArea(empty).error, "required");
  for (const bad of ["0", "-1", "abc", "1e9", "Infinity", "NaN", "2,5", "0x10", "1e3", "2 5", ".", "10001"]) assert.equal(parseArea(bad).error, "invalid", bad);
});

test("the request carries the login token and the area", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.headers.Authorization]);
    return new Response(JSON.stringify(body()), { status: 200 });
  });
  await fetchYieldBaseline("tok");
  await fetchYieldBaseline("tok", { area: 2.5, unit: "acres" });
  assert.ok(calls[0][0].endsWith("/api/yield/baseline?unit=acres"));
  assert.ok(calls[1][0].endsWith("/api/yield/baseline?unit=acres&area=2.5"));
  assert.ok(calls.every((c) => c[1] === "Bearer tok"));
});

test("every text of the panel exists in Hindi and Kannada", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const keys = [...read("../src/components/widgets/YieldBaselinePanel.jsx").matchAll(/\bt\("([^"]+)"/g)].map((m) => m[1]);
  // Fixed sentences and names sent by the backend.
  const py = read("../../backend/crop_yield.py").replace(/"\s*\n\s*"/g, "");
  keys.push(...[...py.matchAll(/^(?:LABEL|METHOD|NOTE_\w+) = \(?"([^"]+)"/gm)].map((m) => m[1]));
  keys.push(...[...py.matchAll(/(?:attribution|reuse_permission)="([^"]+)"/g)].map((m) => m[1]));
  keys.push("Rice (Paddy)", "Wheat", "Sugarcane", "Kharif", "Rabi", "acres", "hectares", "tonnes", "tonnes/hectare");
  assert.ok(keys.length > 35);
  for (const lang of ["hi", "kn"]) {
    assert.deepEqual(keys.filter((k) => !TRANSLATIONS[lang][k]), [], lang);
  }
});
