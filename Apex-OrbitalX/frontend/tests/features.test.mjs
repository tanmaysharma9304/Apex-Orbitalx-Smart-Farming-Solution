// Run from frontend/:  node --test tests/features.test.mjs
// Fields, history, market, money, wildlife and the All Features list.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CAPABILITIES, STATUS } from "../src/config/capabilities.js";
import { findStage } from "../src/config/lifecycle.js";
import { NAV_GROUPS, NAV_ITEMS, NAV_SECTIONS, findPage } from "../src/config/navigation.js";
import { CREDIT_OPTIONS, LOAN_QUESTIONS, MONEY_HELP } from "../src/data/finance.js";
import { COMMODITIES, PRICE_SITES } from "../src/data/market.js";
import { PREDICTIONS } from "../src/data/predictions.js";
import { APPLY_STEPS, INSTITUTIONS, SCHEMES, SCHEME_NEEDS } from "../src/data/schemes.js";
import { IMAGE_SITES, SENSORS } from "../src/data/sensors.js";
import { ELEPHANT_SAFETY, WILDLIFE_CONTACTS } from "../src/data/wildlife.js";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { farmYears } from "../src/lib/farmYears.js";
import { MOISTURE, conditionOf, makeObservation, placesOf } from "../src/lib/fields.js";
import { LOAN_FIELDS, REPAY, loanCost, parseLoan } from "../src/lib/loan.js";
import { distanceKm, placeError } from "../src/lib/place.js";
import { bestOffer, makePrice, netPrice } from "../src/lib/prices.js";
import { SEASONS, averageOf, compareYears, seasonTotals } from "../src/lib/rainHistory.js";
import { SIGHTING_KINDS, makeSighting } from "../src/lib/sightings.js";
import { watchDays } from "../src/lib/weatherRisk.js";

const NOW = new Date(2026, 11, 16, 10).getTime();
const TODAY = "2026-12-16";
const HERE = { lat: 15.77, lng: 76.76 };
const FAR = { lat: 12.97, lng: 77.59 };
const src = new URL("../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, src), "utf8");
const NEW_PAGES = ["Ai", "Features", "Fields", "Finance", "History", "Market", "Monitoring", "Satellite", "Wildlife"].map((n) => `pages/${n}Page.jsx`);

test("places near Sindhanur are accepted and far ones are refused", () => {
  assert.ok(distanceKm(HERE) < 5);
  assert.equal(placeError(HERE), null);
  assert.equal(placeError(""), null);
  assert.ok(placeError(FAR));
});

test("only fields with a location go on the map", () => {
  assert.deepEqual(placesOf([{ id: 1, name: "A" }, { id: 2, name: "B", place: HERE }]), [{ id: 2, label: "B", place: HERE }]);
});

test("a ground note needs a field and something to say", () => {
  const fields = [{ id: 1, name: "A" }];
  assert.ok(makeObservation(fields, { fieldId: "9", date: TODAY, note: "x" }, NOW).errors.fieldId);
  assert.ok(makeObservation(fields, { fieldId: "1", date: TODAY }, NOW).errors.moisture);
  assert.ok(makeObservation(fields, { fieldId: "1", date: "2026-12-17", note: "x" }, NOW).errors.date);
  assert.deepEqual(makeObservation(fields, { fieldId: "1", date: TODAY, moisture: "wet", photo: {} }, NOW).entry,
    { id: NOW, fieldId: 1, date: TODAY, moisture: "wet", photo: true });
});

test("a crop's condition comes only from the farmer's recent notes", () => {
  assert.equal(conditionOf([], NOW).state, "none");
  assert.equal(conditionOf([{ date: "2026-10-01", signs: ["healthy"] }], NOW).state, "none");
  assert.equal(conditionOf([{ date: TODAY, signs: ["healthy"] }], NOW).state, "healthy");
  assert.equal(conditionOf([{ date: TODAY, signs: ["insects"] }], NOW).state, "check");
});

test("season rain is a plain sum, and a missing month gives no total", () => {
  const month = (year, m, rain, suspect = false) => ({ month: `${year}-${String(m).padStart(2, "0")}`, year, rain, suspect });
  const series = [6, 7, 8, 9].flatMap((m) => [month(2000, m, 100), month(2001, m, m === 8 ? null : 100), month(2002, m, 200, m === 6)]);
  const totals = seasonTotals(series, "monsoon");
  assert.deepEqual(totals.map((y) => y.total), [400, null, 800]);
  assert.equal(totals[2].suspect, true);
  assert.deepEqual(averageOf(totals), { mean: 400, years: 1 });
  assert.equal(averageOf([]), null);
  assert.deepEqual(compareYears(series, 2000, 2001)[7], { month: 8, a: 100, b: null });
  assert.deepEqual(SEASONS.flatMap((s) => s.months).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test("farm years keep crops and years apart", () => {
  const years = farmYears([{ id: 1, crop: "Paddy", date: "2025-11-01", amount: 40 }],
    [{ id: 2, crop: "Paddy", date: "2026-01-05", amount: 10, price: 2000 }]);
  assert.deepEqual(years, [
    { year: 2026, crop: "Paddy", harvested: null, sold: 10, money: 20000 },
    { year: 2025, crop: "Paddy", harvested: 40, sold: 0, money: 0 },
  ]);
});

test("price notes are the farmer's own, and the best offer needs two recent notes", () => {
  assert.deepEqual(Object.keys(makePrice("Paddy", { date: TODAY, market: "", price: "0", costs: "-1" }, NOW).errors).sort(), ["costs", "market", "price"]);
  assert.ok(makePrice("Paddy", { date: TODAY, market: "A", price: "10", costs: "20" }, NOW).errors.costs);
  const note = (id, date, price, costs) => ({ id, date, market: `M${id}`, price, costs });
  const a = note(1, TODAY, 2100, 150), b = note(2, "2026-12-14", 2050, 20), old = note(3, "2026-10-01", 3000, 0);
  assert.equal(netPrice(a), 1950);
  assert.equal(bestOffer([a, b, old]).id, 2);
  assert.equal(bestOffer([a, old]), null);
  assert.equal(bestOffer([]), null);
});

test("loan cost is standard arithmetic", () => {
  assert.equal(parseLoan({ amount: "", rate: "", months: "1.5" }).ready, false);
  assert.equal(parseLoan({ amount: "100", rate: "0", months: "12" }).ready, true);
  const loan = { amount: 100000, rate: 12, months: 12 };
  assert.deepEqual(loanCost(loan, "end"), { payment: 112000, payments: 1, total: 112000, interest: 12000 });
  assert.equal(Math.round(loanCost(loan, "monthly").payment), 8885);
  assert.equal(loanCost({ ...loan, rate: 0 }, "monthly").interest, 0);
});

test("a sighting needs a date and a kind", () => {
  assert.deepEqual(Object.keys(makeSighting({ date: "", kind: "x" }, NOW).errors).sort(), ["date", "kind"]);
  assert.deepEqual(makeSighting({ date: TODAY, kind: "seen", place: HERE }, NOW).entry, { id: NOW, date: TODAY, kind: "seen", place: HERE });
});

test("only days that reach a warning level are listed", () => {
  const day = (date, o) => ({ date, rain: 0, tMax: 30, code: 1, rainChance: 0, ...o });
  const list = watchDays([day("a"), day("b", { rain: 60 }), day("c", { tMax: 41 }), day("d", { code: 95 })]);
  assert.deepEqual(list.map((d) => [d.day.date, d.hazards.map((h) => `${h.id} ${h.level}`).join()]),
    [["b", "flood Medium"], ["c", "heat High"], ["d", "storm High"]]);
  assert.deepEqual(watchDays(undefined), []);
});

test("all eleven capabilities are listed with an honest status and working pages", () => {
  assert.equal(CAPABILITIES.length, 11);
  assert.equal(new Set(CAPABILITIES.map((c) => c.id)).size, 11);
  for (const c of CAPABILITIES) {
    assert.ok(STATUS[c.status] && c.has, c.id);
    assert.ok(c.status === "ready" || c.missing, `${c.id} must say what is missing`);
    assert.ok(c.group === "journey" || NAV_SECTIONS.some((s) => s.id === c.group), c.id);
    for (const id of c.pages) assert.ok(findStage(id) || findPage(id)?.ready, `${c.id}: ${id}`);
  }
  assert.equal(CAPABILITIES.find((c) => c.id === "ai").status, "soon");
  for (const s of NAV_SECTIONS) assert.ok(NAV_GROUPS[s.id].length);
});

test("every menu page has a component, and page links open real pages", () => {
  const dashboard = read("Dashboard.jsx");
  for (const item of NAV_ITEMS) assert.match(dashboard, new RegExp(`^  ${item.id}: `, "m"), item.id);
  for (const file of [...NEW_PAGES, "pages/Home.jsx", "pages/WeatherPage.jsx"]) {
    const text = read(file);
    const ids = [...text.matchAll(/ids=\{\[([^\]]+)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
    for (const m of text.matchAll(/onNavigate\("([^"]+)"\)/g)) ids.push(m[1]);
    for (const id of ids) assert.ok(findPage(id), `${file}: ${id}`);
  }
});

test("new pages state no price, interest rate, elephant position or prediction", () => {
  const files = [...NEW_PAGES, "data/finance.js", "data/market.js", "data/predictions.js", "data/wildlife.js", "config/capabilities.js"];
  for (const f of files) assert.doesNotMatch(read(f), /₹\s?\d|\d\s?%|\blat:|\blng:|Math\.random/, f);
  assert.deepEqual(Object.keys(COMMODITIES), ["Paddy", "Wheat", "Sugarcane"]);
});

test("every scheme has a need, and outside links are https or phone numbers", () => {
  assert.deepEqual(SCHEME_NEEDS.flatMap(([, , names]) => names).sort(), SCHEMES.map(([name]) => name).sort());
  for (const l of [...PRICE_SITES, ...IMAGE_SITES, ...MONEY_HELP, ...INSTITUTIONS, ...WILDLIFE_CONTACTS, ...CREDIT_OPTIONS]) assert.match(l.href, /^(https:\/\/|tel:\d+$)/, l.href);
});

test("all text on the new pages has Hindi and Kannada", () => {
  const keys = new Set();
  const add = (...list) => list.flat(Infinity).filter(Boolean).forEach((k) => keys.add(k));
  add(NAV_ITEMS.map((p) => p.label), NAV_SECTIONS.map((s) => s.label), Object.values(STATUS).map(([l]) => l));
  add(CAPABILITIES.map((c) => [c.name, c.has, c.missing]), PREDICTIONS.map((p) => [p.name, p.would, p.have, p.missing]));
  add(SENSORS.map((s) => [s.sees, s.pixel, s.repeat, s.clouds]), Object.values(COMMODITIES).map((c) => [c.support, c.buyers]), ELEPHANT_SAFETY);
  add([...PRICE_SITES, ...IMAGE_SITES, ...MONEY_HELP, ...INSTITUTIONS, ...WILDLIFE_CONTACTS].map((l) => l.what));
  add(CREDIT_OPTIONS.map((o) => [o.name, o.about, o.where]), [...LOAN_QUESTIONS, ...APPLY_STEPS].map((i) => i.text), SCHEME_NEEDS.map((n) => n[1]));
  add(LOAN_FIELDS.map((f) => [f.label, f.unit]), [...REPAY, ...MOISTURE, ...SIGHTING_KINDS].map((o) => o[1]), SEASONS.map((s) => s.label));
  for (const bad of [makeObservation([], { place: FAR }, NOW), makeObservation([{ id: 1 }], { fieldId: 1 }, NOW),
    makePrice("Paddy", { costs: "-1" }, NOW), makePrice("Paddy", { price: "1", costs: "2" }, NOW), makeSighting({ date: "2027-01-01" }, NOW)]) add(Object.values(bad.errors));
  add("PAST DATA", "The photo could not be saved. Try another photo.");
  const files = [...NEW_PAGES, "pages/HazardsPage.jsx", "pages/SchemesPage.jsx", "pages/WeatherPage.jsx", "pages/Home.jsx", "Dashboard.jsx",
    ...["FieldForm", "PlaceInput", "AreaSketch", "FieldPhoto"].map((n) => `components/fields/${n}.jsx`), "components/ui/NotConnected.jsx",
    ...["RainHistoryPanel", "PriceNotesChart", "WatchDays"].map((n) => `components/widgets/${n}.jsx`), "components/lifecycle/StageErrorBoundary.jsx"];
  for (const f of files) {
    for (const m of read(f).matchAll(/\bt\([^"()]*"([^"]+)"(?: : "([^"]+)")?|label: "([^"]+)"|what: "([^"]+)"|setMessage\("([^"]+)"|setProblem\("([^"]+)"|^ {2}\d: "([^"]+)"|\w+: \["([A-Z][^"]+)", "/gm)) add(m.slice(1));
  }
  for (const lang of ["hi", "kn"]) assert.deepEqual([...keys].filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});
