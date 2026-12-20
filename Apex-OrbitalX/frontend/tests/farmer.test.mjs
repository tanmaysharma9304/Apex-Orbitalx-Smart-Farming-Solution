// Run from frontend/:  node --test tests/farmer.test.mjs
// The farmer-first pages: farm setup, crop recommendation, daily advice, alerts.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { JOURNEY_CROPS } from "../src/config/lifecycle.js";
import { NAV_GROUPS, NAV_ITEMS, NAV_SECTIONS, findPage } from "../src/config/navigation.js";
import { CROP_NEEDS, SOURCES } from "../src/data/cropNeeds.js";
import { SOWING_CALENDAR } from "../src/data/cropCalendar.js";
import { SOWING_DATES } from "../src/data/sowingDates.js";
import { VARIETIES } from "../src/data/cropGuide.js";
import { CANE_WATER, CROP_TASKS, FOOD_BY_STAGE, LOOK_BY_STAGE, STAGES_OF, WATER_BY_STAGE } from "../src/data/cropTasks.js";
import { POST_HARVEST, POST_STEPS } from "../src/data/postHarvest.js";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { dailyPlan } from "../src/lib/advisory.js";
import { ALERT_TABS, NOT_CONNECTED, buildAlerts } from "../src/lib/alerts.js";
import { bagsFor, needsOf } from "../src/lib/cropNeeds.js";
import { AMOUNT_QUESTIONS, EMPTY_FARM, FARM_STEPS, RESOURCE_QUESTIONS, parseFarm, startOf, startValue, toResources } from "../src/lib/farm.js";
import { FIELD_IDS, MAX_FIELDS, OWN_KEYS, fieldName, freeId, parseFields, startAnswers, storageKey } from "../src/lib/farmFields.js";
import { bestDate } from "../src/lib/sowDate.js";
import { scaleBar, tilesFor, toPlace, toWorld } from "../src/lib/mapMath.js";
import { CHECK_LABELS, FIXES, LEVELS, LEVEL_LABELS, STATE_LABELS, assessAll, assessCrop, suggestPlans } from "../src/lib/suitability.js";
import { assessRisks } from "../src/lib/weatherRisk.js";
import { RECOMMENDATION_API, fetchRecommendations, normalizeRecommendations } from "../src/services/recommendations.js";

const src = new URL("../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, src), "utf8");
const HERE = { lat: 15.8, lng: 76.8 };
const FARM = { place: HERE, irrigation: "full", tractor: "own", labour: "yes", fertilizer: 1000, money: 100000, acres: 2.5, months: 6, start: "" };
const NOW = new Date(2026, 11, 16, 10).getTime();
const before = (n) => { const d = new Date(2026, 11, 16 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const forecast = (rain) => ({ current: { humidity: 40 }, days: Array.from({ length: 16 }, (_, i) => ({ date: `2026-12-${16 + i}`, rain, tMax: 30, windMax: 5, rainChance: 0, code: 1 })) });
const levels = (farm, month) => Object.fromEntries(assessAll({ ...FARM, ...farm }, { month }).map((r) => [r.crop, r.level]));
const stateOf = (result, id) => result.checks.find((c) => c.id === id).state;

test("the farm needs every answer, and only valid ones", () => {
  assert.deepEqual(Object.keys(parseFarm(EMPTY_FARM).errors).sort(), ["acres", "fertilizer", "irrigation", "labour", "money", "months", "place", "tractor"]);
  assert.equal(parseFarm(null).farm, null);
  assert.deepEqual(parseFarm({ ...FARM, acres: "2.5", months: "6", extra: 1 }).farm, FARM);
  for (const acres of ["", "0", "-1", "x", "10001"]) assert.ok(parseFarm({ ...FARM, acres }).errors.acres, acres);
  for (const months of ["", "0", "4.5", "37", "x"]) assert.ok(parseFarm({ ...FARM, months }).errors.months, months);
  assert.ok(parseFarm({ ...FARM, place: { lat: 12.97, lng: 77.59 } }).errors.place);
  assert.ok(parseFarm({ ...FARM, tractor: "plane" }).errors.tractor);
  // Amounts: 0 is fine, the words saved by an older version are asked again.
  assert.equal(parseFarm({ ...FARM, fertilizer: "0", money: "0" }).farm.money, 0);
  for (const id of ["fertilizer", "money"]) for (const bad of ["", "-1", "yes", "none", "2e9"]) assert.deepEqual(Object.keys(parseFarm({ ...FARM, [id]: bad }).errors), [id], bad);
  assert.deepEqual(FARM_STEPS.map((s) => s.id), ["place", "land", "resources", "time"]); // the needs depend on the acres
});

test("seed, fertilizer and money follow the published figures and the land", () => {
  // 150:75:75 per hectare is 163 kg DAP, 262 kg urea and 125 kg MOP.
  const bags = bagsFor(CROP_NEEDS.Paddy.npk);
  assert.deepEqual(Object.values(bags).map(Math.round), [262, 163, 125]);
  assert.equal(Math.round(bags.urea * 0.46 + bags.dap * 0.18), 150);
  assert.deepEqual(needsOf("Paddy", 1), { seed: { low: 24, high: 24 }, bags: { urea: 106, dap: 66, mop: 51 }, fertilizer: 223, money: 28800 });
  assert.deepEqual(needsOf("Wheat", 1), { seed: { low: 40, high: 51 }, bags: { urea: 62, dap: 66, mop: 34 }, fertilizer: 162, money: 13200 });
  assert.deepEqual(needsOf("Sugarcane", 2.471), { seed: { low: 6000, high: 7000 }, pieces: 38000, bags: { urea: 480, dap: 163, mop: 317 }, fertilizer: 960, money: 78700 });
  assert.equal(needsOf("Wheat", "").money, 0);
  for (const crop of JOURNEY_CROPS) assert.ok(CROP_NEEDS[crop].sources.every((id) => /^https?:/.test(SOURCES[id][2])), crop);
});

test("farm answers reach the older pages without losing their own answers", () => {
  assert.deepEqual(toResources({ ...FARM, tractor: "rent" }, { water: "canal", manure: "some", budget: 5 }), { water: "canal", manure: "some", budget: 100000, land: 2.5, landUnit: "acres", machines: "hire" });
  assert.equal(toResources({ ...FARM, irrigation: "rain" }, { water: "canal" }).water, "rain");
  assert.equal("budget" in toResources({ ...FARM, money: 0 }, { budget: 5 }), false);
  assert.equal("water" in toResources(FARM, { water: "rain" }), false);
});

test("the chosen months are respected, but never decide alone", () => {
  assert.equal(levels({ months: 4 }, 12).Sugarcane, "LOW");
  assert.equal(levels({ months: 18 }, 1).Sugarcane, "MEDIUM"); // soil is not checked
  assert.equal(levels({ months: 18 }, 1).Paddy, "LOW");
  assert.equal(levels({ months: 18, irrigation: "rain" }, 1).Sugarcane, "LOW");
  assert.equal(levels({ months: 18 }, 4).Sugarcane, "LOW"); // not the season
  assert.equal(levels({ months: 6 }, 6).Paddy, "HIGH");
  assert.equal(levels({ months: 4 }, 6).Paddy, "MEDIUM"); // only short varieties fit
});

test("season, water, soil and resources each change the result", () => {
  const paddy = (farm, o = {}) => assessCrop("Paddy", { ...FARM, ...farm }, { month: 6, ...o });
  assert.equal(stateOf(paddy({ irrigation: "limited" }), "water"), "warn");
  assert.equal(stateOf(paddy({ labour: "none" }), "labour"), "warn");
  assert.equal(stateOf(paddy({ tractor: "none" }), "tractor"), "warn");
  // 2.5 acres of paddy: 556 kg and about 72,000 rupees
  assert.deepEqual([555, 556].map((fertilizer) => stateOf(paddy({ fertilizer }), "fertilizer")), ["warn", "good"]);
  assert.deepEqual([71999, 72000].map((money) => stateOf(paddy({ money }), "money")), ["warn", "good"]);
  assert.equal(stateOf(paddy({ money: 72000, acres: 5 }), "money"), "warn"); // more land needs more
  assert.deepEqual(paddy({ money: "500" }).checks.find((c) => c.id === "money").vars, { need: 72000, have: 500 });
  assert.equal(paddy({ irrigation: "limited", tractor: "none" }).level, "MEDIUM");
  assert.equal(paddy({ irrigation: "limited", tractor: "none", labour: "none", fertilizer: 0, money: 0 }).level, "LOW");
  assert.equal(paddy({}, { ph: 9.2 }).level, "LOW");
  assert.equal(stateOf(paddy({}, { ph: 7 }), "soil"), "good");
  assert.equal(stateOf(assessCrop("Wheat", FARM, { month: 11 }), "soil"), "unknown");
  assert.equal(stateOf(assessCrop("Wheat", FARM, { month: 12 }), "season"), "warn");
  assert.deepEqual(assessCrop("Wheat", FARM, { month: 2 }).checks.find((c) => c.id === "season").vars, { month: 11 });
  assert.deepEqual(Object.values(levels({ irrigation: "rain", labour: "none" }, 6)), ["LOW", "LOW", "LOW"]);
});

test("a farmer can have up to four fields, and always has one", () => {
  assert.deepEqual(parseFields(null), { list: [{ id: "f1", name: "" }], active: "f1" });
  assert.deepEqual(parseFields({ active: "f9", list: [{ id: "f3", name: "Hill" }, { id: "f2" }, { id: "x" }, null] }),
    { list: [{ id: "f2", name: "" }, { id: "f3", name: "Hill" }], active: "f2" });
  assert.equal(MAX_FIELDS, 4);
  assert.equal(freeId([{ id: "f1" }, { id: "f3" }]), "f2");
  assert.equal(freeId(FIELD_IDS.map((id) => ({ id }))), null);
  const t = (text, v) => text.replace("{n}", v?.n);
  assert.deepEqual([{ id: "f2", name: "" }, { id: "f2", name: "Hill" }].map((f) => fieldName(f, t)), ["Field 2", "Hill"]);
  assert.deepEqual(startAnswers(FARM), { tractor: "own", labour: "yes" }); // amounts belong to one field
  assert.equal(startAnswers(null), null);
});

test("field 1 keeps the old keys, other fields have their own", () => {
  assert.equal(storageKey(7, "farm"), "apex:7:farm");
  assert.equal(storageKey(7, "farm", "f1"), "apex:7:farm");
  assert.equal(storageKey(7, "farm", "f2"), "apex:7:f2:farm");
  assert.equal(storageKey(7, "priceNotes", "f2"), "apex:7:priceNotes"); // shared by all fields
  // Every name used in the code is either one field's own or meant to be shared.
  const SHARED = ["farmFields", "fields", "observations", "priceNotes", "sightings", "streetMap", "handbookCrop", "loan", "loanQuestions", "schemeSteps"];
  const names = new Set();
  for (const file of readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f))) {
    for (const m of read(file.replaceAll("\\", "/")).matchAll(/useFarmerStorage\("(\w+)"|storageKey="(\w+)"|\w+_KEY = "(\w+)"/g)) names.add(m[1] ?? m[2] ?? m[3]);
  }
  for (const other of ["access_token", "apexTheme", "apexUnits", "apexLang"]) names.delete(other);
  assert.deepEqual([...names].filter((n) => !OWN_KEYS.includes(n) && !SHARED.includes(n)), []);
  assert.deepEqual(OWN_KEYS.filter((n) => !names.has(n)), []);
});

test("paddy is not suggested in December, whatever the months", () => {
  for (const month of [12, 1]) for (const months of [4, 5, 6]) assert.equal(levels({ months }, month).Paddy, "LOW", `${month}/${months}`);
  assert.deepEqual(levels({ months: 4 }, 12), { Wheat: "MEDIUM", Paddy: "LOW", Sugarcane: "LOW" });
  assert.deepEqual(levels({ months: 4 }, 10), { Wheat: "LOW", Paddy: "LOW", Sugarcane: "LOW" }); // waiting uses one month
  assert.equal(levels({ months: 5 }, 10).Wheat, "MEDIUM");
});

test("the best sowing date follows the source, the chosen month and today", () => {
  const now = new Date(2026, 11, 17, 23);
  const at = (crop, year, month, today = now) => { const b = bestDate(crop, { year, month }, today); return [b.date, b.late, b.days]; };
  assert.deepEqual(at("Paddy", 2027, 6), ["2027-06-15", false, 180]);
  assert.deepEqual(at("Paddy", 2027, 7), ["2027-07-01", true, 196]);
  assert.deepEqual(at("Wheat", 2027, 11), ["2027-11-01", false, 319]);
  assert.deepEqual(at("Wheat", 2026, 12), ["2026-12-17", true, 0]); // never in the past
  assert.deepEqual(at("Wheat", 2026, 11, new Date(2026, 10, 10)), ["2026-11-10", false, 0]);
  assert.deepEqual(at("Wheat", 2026, 11, new Date(2026, 10, 27)), ["2026-11-27", true, 0]);
  assert.deepEqual(at("Sugarcane", 2027, 1), ["2027-01-01", false, 15]);
  assert.deepEqual(at("Sugarcane", 2027, 3).slice(0, 2), ["2027-03-01", true]);
  assert.deepEqual(at("Sugarcane", 2027, 8).slice(0, 2), ["2027-08-01", false]);
  // Every usual month of a crop has a date in that month, with a reason.
  for (const crop of JOURNEY_CROPS) for (const month of SOWING_CALENDAR.find((c) => c.id === crop).months) {
    const best = bestDate(crop, { year: 2028, month }, now);
    assert.equal(best.date.slice(0, 7), startValue({ year: 2028, month }), crop);
    assert.ok(best.why && /^https:/.test(best.source[1]), `${crop} ${month}`);
  }
});

test("every suggested time gives that crop a good enough level", () => {
  const rows = (farm, start) => suggestPlans({ ...FARM, ...farm }, start).map((p) => [p.crop, startValue(p.sow), p.months, startValue(p.harvest), p.late]);
  assert.deepEqual(rows({}, { year: 2026, month: 12 }), [["Wheat", "2026-12", 4, "2027-04", true], ["Sugarcane", "2027-01", 12, "2028-01", false], ["Paddy", "2027-06", 5, "2027-11", false]]);
  assert.deepEqual(rows({ irrigation: "rain" }, { year: 2026, month: 12 }), []);
  for (let month = 1; month <= 12; month++) for (const p of suggestPlans(FARM, { year: 2026, month })) {
    assert.notEqual(levels({ months: p.months }, p.sow.month)[p.crop], "LOW", `${p.crop} ${month}`);
  }
});

test("a start month that has passed becomes this month", () => {
  const now = new Date(NOW);
  assert.deepEqual(startOf({ start: "2026-10" }, now), { year: 2026, month: 12 });
  assert.deepEqual(startOf({ start: "2027-06" }, now), { year: 2027, month: 6 });
  for (const start of ["", "x", "2027-13", undefined]) assert.deepEqual(startOf({ start }, now), { year: 2026, month: 12 });
  assert.equal(parseFarm({ ...FARM, start: "2027-06" }).farm.start, "2027-06");
  assert.equal(parseFarm({ ...FARM, start: "soon" }).farm.start, "");
});

test("results are always marked as demonstration rules until the server answers", async () => {
  assert.equal(RECOMMENDATION_API, null);
  const { source, results } = await fetchRecommendations(FARM, { month: 6 });
  assert.equal(source, "demo");
  assert.deepEqual(results.map((r) => r.crop).sort(), [...JOURNEY_CROPS].sort());
  assert.match(read("pages/RecommendPage.jsx"), /source === "demo"[\s\S]+DEMONSTRATION/);
  assert.doesNotMatch(JSON.stringify(results), /score|percent|%/);
});

test("a server answer is checked before it is shown", () => {
  const good = { crop: "Paddy", level: "HIGH", months: { low: 4, high: 5 }, checks: [{ id: "soil", state: "good", text: "ok" }] };
  assert.equal(normalizeRecommendations({ source: "rules", results: [good] }).results[0].level, "HIGH");
  for (const bad of [null, {}, { source: "demo", results: [] }, { source: "rules", results: [{ ...good, level: 0.9 }] },
    { source: "rules", results: [{ ...good, crop: "Coffee" }] }, { source: "model", results: [{ ...good, checks: [{ id: "x" }] }] }]) {
    assert.throws(() => normalizeRecommendations(bad));
  }
});

test("daily advice follows the crop, its age and the rain", () => {
  const ids = (crop, days, rain = 0) => dailyPlan(crop, before(days), NOW, forecast(rain)).today.map((t) => t.id);
  assert.deepEqual(ids("Paddy", 22), ["weed1", "water", "food", "look"]);
  assert.deepEqual(ids("Wheat", 22), ["water1", "food", "look"]); // no second watering line
  assert.deepEqual(ids("Wheat", 22, 8), ["water", "food", "look"]); // rain: wait
  assert.match(dailyPlan("Wheat", before(22), NOW, forecast(8)).today[0].text, /^Wait/);
  assert.deepEqual(ids("Sugarcane", 100), ["earth", "water", "food", "look"]);
  assert.deepEqual(ids("Wheat", 200), ["past"]);
  assert.equal(dailyPlan("Sugarcane", before(100), NOW, null).today[1].text, CANE_WATER.winter);
});

test("the next stage, harvest and coming work have the right dates", () => {
  const plan = dailyPlan("Paddy", "2026-12-01", NOW, null);
  assert.equal(plan.days, 15);
  assert.deepEqual(plan.next, { index: 1, date: "2026-12-27" });
  assert.equal(plan.harvest, "2027-04-10");
  assert.deepEqual(plan.upcoming.map((u) => [u.id, u.date]), [["weed1", "2026-12-21"], ["weed2", "2027-01-10"], ["drain", "2027-03-21"]]);
  assert.deepEqual(plan.weather, []); // no forecast, no weather advice
  assert.equal(dailyPlan("Paddy", before(120), NOW, null).next, null);
});

test("alerts come only from the live forecast", () => {
  assert.deepEqual(buildAlerts([], undefined), []);
  const { days } = forecast(0);
  days[2] = { ...days[2], code: 95 };
  days[4] = { ...days[4], tMax: 41 };
  const list = buildAlerts(assessRisks(days, new Date(NOW)), days);
  assert.deepEqual(list.map((a) => [a.id, a.group, a.level, a.from]),
    [["heat", "weather", "High", "2026-12-20"], ["dry", "disaster", "Medium", null], ["storm", "weather", "Medium", "2026-12-18"]]);
  assert.ok(list.every((a) => !NOT_CONNECTED.some((n) => n.id === a.id)));
});

test("map maths goes there and back", () => {
  const back = toPlace(toWorld(HERE, 14), 14);
  assert.ok(Math.abs(back.lat - HERE.lat) < 1e-9 && Math.abs(back.lng - HERE.lng) < 1e-9);
  const tiles = tilesFor(HERE, 14, 600, 300);
  assert.ok(tiles.length >= 6 && tiles.length <= 12);
  const { km, width } = scaleBar(15.8, 14, 100);
  assert.equal(km, 0.5);
  assert.ok(width > 50 && width <= 100);
});

test("the menu is short: five main pages, four services and one link to the rest", () => {
  assert.deepEqual(NAV_GROUPS.main.map((p) => p.id), ["home", "farm", "recommend", "daily", "alerts"]);
  assert.deepEqual(NAV_GROUPS.services.map((p) => p.id), ["types", "finance", "market", "post"]);
  assert.equal(NAV_GROUPS.end[0].id, "more");
  const inMenu = new Set([...NAV_GROUPS.main, ...NAV_GROUPS.services, ...NAV_GROUPS.end].map((p) => p.id));
  const inMore = new Set(NAV_SECTIONS.flatMap((s) => NAV_GROUPS[s.id].map((p) => p.id)));
  for (const p of NAV_ITEMS) assert.ok(inMenu.has(p.id) || inMore.has(p.id), `${p.id} cannot be reached`);
});

const PAGES = ["FarmerHome", "MyFarmPage", "RecommendPage", "DailyPage", "AlertsPage", "CropTypesPage", "PostProcessingPage", "MorePage"].map((n) => `pages/${n}.jsx`);
const PARTS = [...["AlertCard", "FieldBar", "FarmFacts", "FarmMap", "FarmPhotos", "FarmSetup", "NeedsFarm", "SowingDate", "StageBar", "TodayList", "WeatherStrip"].map((n) => `components/farm/${n}.jsx`),
  ...["CompareTable", "CropResult", "CropTabs", "Marks", "Needs", "PlanList", "SowDate"].map((n) => `components/recommend/${n}.jsx`)];

test("links on the new pages open real pages", () => {
  for (const file of [...PAGES, ...PARTS]) {
    const text = read(file);
    const ids = [...text.matchAll(/ids=\{\[([^\]]+)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
    for (const m of text.matchAll(/onNavigate\((?:\w+ \? "([^"]+)" : )?"([^"]+)"\)/g)) ids.push(...m.slice(1).filter(Boolean));
    for (const id of ids) assert.ok(findPage(id), `${file}: ${id}`);
  }
});

test("every crop has complete guides, and links are https", () => {
  for (const crop of JOURNEY_CROPS) {
    assert.equal(STAGES_OF[crop].length, 4);
    assert.ok(CROP_TASKS[crop].length && VARIETIES[crop].text && POST_HARVEST[crop].sell);
    for (const id of Object.keys(POST_HARVEST[crop])) assert.ok(POST_STEPS.some((s) => s.id === id), id);
    for (const task of CROP_TASKS[crop]) assert.ok(task.from <= task.to, task.id);
    if (VARIETIES[crop].href) assert.match(VARIETIES[crop].href, /^https:/);
  }
});

// Every English text the new pages can show.
export function farmerTexts() {
  const keys = new Set();
  const add = (...list) => list.flat(Infinity).filter(Boolean).forEach((k) => keys.add(k));
  add(NAV_ITEMS.map((p) => p.label), NAV_SECTIONS.map((s) => s.label), ["Farm services", "Crops", "Today", "Alerts"]);
  add(LEVELS, Object.values(CHECK_LABELS), Object.values(FIXES), Object.values(LEVEL_LABELS), Object.values(STATE_LABELS));
  add(FARM_STEPS.map((s) => [s.title, s.short]), RESOURCE_QUESTIONS.map((q) => [q.label, q.options.map((o) => o.slice(1))]), AMOUNT_QUESTIONS.map((q) => [q.label, q.unit]));
  add(Object.values(SOWING_DATES).flat().map((x) => [x.why, x.late]));
  add(Object.values(CROP_NEEDS).map((c) => c.note), Object.values(SOURCES).map((x) => x[0]), ["Seed", "Money"]);
  add(Object.values(parseFarm(EMPTY_FARM).errors));
  for (const irrigation of ["full", "limited", "rain"]) for (const has of ["yes", "limited", "none"]) for (const months of [4, 7, 9, 18]) for (const ph of [null, 5, 7, 8]) {
    for (let month = 1; month <= 12; month++) add(assessAll({ irrigation, labour: has, tractor: has, acres: 1, fertilizer: has === "yes" ? 1e6 : 0, money: has === "yes" ? 1e6 : 0, months }, { month, ph }).map((r) => r.checks.map((c) => c.text)));
  }
  add(Object.values(STAGES_OF), Object.values(WATER_BY_STAGE), Object.values(CANE_WATER), FOOD_BY_STAGE, LOOK_BY_STAGE, Object.values(CROP_TASKS).flat().map((x) => [x.title, x.text]));
  for (const crop of JOURNEY_CROPS) for (const rain of [0, 8]) for (let d = 0; d < 400; d += 5) add(dailyPlan(crop, before(d), NOW, forecast(rain)).today.map((x) => [x.title, x.text]));
  add(POST_STEPS.map((s) => s.title), Object.values(POST_HARVEST).map((c) => Object.values(c)), Object.values(VARIETIES).map((v) => v.text));
  add(ALERT_TABS.map((x) => x[1]), NOT_CONNECTED.map((n) => [n.name, n.text]), "High risk", "Medium risk", "About {n} months", "About {a} to {b} months", "Field {n}", "Not set up yet", "Not sown yet", "Day {n}", "Today's work is done");
  for (const f of [...PAGES, ...PARTS, "lib/geolocate.js", "pages/FinancePage.jsx", "features/water-nutrients/NutrientStatus.jsx", "features/water-nutrients/stage.js"]) {
    for (const m of read(f).matchAll(/\bt\(\s*(?:[\w. ()]+\? )?"([^"]+)"(?: : "([^"]+)")?|[?:] t\("([^"]+)"|what: "([^"]+)"|setState\("([A-Z][^"]+)"|\["\w+", "([A-Z][^"]+)", (?:"([A-Z][^"]+)"|t\()|^ {4}\["([A-Z][^"]+)",|(?:\d: |Error\()"([A-Z][^"]+)"/gm)) add(m.slice(1));
  }
  return [...keys];
}

test("all text on the farmer pages has Hindi and Kannada", () => {
  const keys = farmerTexts();
  assert.ok(keys.length > 250);
  for (const lang of ["hi", "kn"]) assert.deepEqual(keys.filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});
