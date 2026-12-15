// Checks the stages from Prepare Land to Plan Harvest.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { JOURNEY_CROPS } from "../src/config/lifecycle.js";
import { SOWING_CALENDAR } from "../src/data/cropCalendar.js";
import { STAGE_END_DAYS } from "../src/data/growthStages.js";
import { HANDBOOK } from "../src/data/handbook.js";
import { OFFICIAL_NOTES, officialNotes } from "../src/data/officialNotes.js";
import { SIGNS, makeEntry } from "../src/features/monitor/notes.js";
import { METHODS, cropDays, harvestChecklist, harvestWindow, planError } from "../src/features/plan-harvest/harvest.js";
import { KINDS, latestByKind, makeRecord } from "../src/features/water-nutrients/records.js";
import { buildChecklist } from "../src/features/prepare-land/checklist.js";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { RESOURCE_FIELDS } from "../src/lib/farmResources.js";
import { entriesOf } from "../src/lib/log.js";
import { SOWING_METHODS, daysSince, parseSowing, sowingDateOf } from "../src/lib/sowing.js";

const NOW = new Date(2026, 11, 15, 10, 0).getTime();
const optionsOf = (id) => RESOURCE_FIELDS.find((f) => f.id === id).options.map(([value]) => value);

test("every journey crop has the data these pages need", () => {
  for (const crop of JOURNEY_CROPS) {
    assert.ok(SOWING_CALENDAR.some((c) => c.id === crop && c.months.length), crop);
    assert.ok(HANDBOOK[crop] && STAGE_END_DAYS[crop] && SOWING_METHODS[crop], crop);
  }
});

test("official notes exist only for crops the plan covers, each with a page", () => {
  assert.deepEqual(Object.keys(OFFICIAL_NOTES), ["Paddy"]);
  assert.deepEqual(officialNotes("Wheat", "sow"), []);
  for (const topics of Object.values(OFFICIAL_NOTES)) {
    for (const [text, page] of Object.values(topics).flat()) assert.ok(text && Number.isInteger(page));
  }
});

test("the checklist follows the farmer's resources and works without them", () => {
  for (const crop of JOURNEY_CROPS) {
    const items = buildChecklist({ crop, resources: null, hasSoilTest: false });
    assert.equal(new Set(items.map((i) => i.id)).size, items.length);
    assert.ok(items.every((i) => i.text));
  }
  const ids = (resources, hasSoilTest) => buildChecklist({ crop: "Paddy", resources, hasSoilTest }).map((i) => i.id);
  const own = ids({ water: "canal", machines: "hire", workers: "both" }, true);
  for (const id of ["water-canal", "machines-hire", "workers", "card"]) assert.ok(own.includes(id), id);
  assert.ok(!ids({ workers: "family" }, false).includes("workers"));
});

test("the checklist gives no doses, depths or dates", () => {
  for (const item of allChecklistItems()) assert.doesNotMatch(item, /\d|\bkg\b|\bcm\b/);
});

test("days are counted by calendar day", () => {
  assert.equal(daysSince("2026-12-15", NOW), 0);
  assert.equal(daysSince("2026-12-14", NOW), 1);
  assert.equal(daysSince("2026-12-16", NOW), -1);
  assert.equal(daysSince("2026-03-01", new Date(2026, 2, 1, 0, 1).getTime()), 0);
  for (const bad of ["", null, undefined, "15-12-2026"]) assert.equal(daysSince(bad, NOW), null);
});

test("a sowing record needs a usable date and keeps only real answers", () => {
  const raw = { date: "2026-11-10", method: "rows", variety: "  X  ", area: "2.5", areaUnit: "acres" };
  assert.deepEqual(parseSowing("Wheat", raw, NOW), { errors: {}, record: { date: "2026-11-10", method: "rows", variety: "X", area: 2.5, areaUnit: "acres" } });
  assert.deepEqual(parseSowing("Wheat", { date: "2026-11-10", method: "setts" }, NOW).record, { date: "2026-11-10" });
  for (const date of ["", "2026-12-16", "2020-01-01"]) assert.ok(parseSowing("Wheat", { date }, NOW).errors.date, date);
  for (const area of ["0", "-1", "x", "10001"]) assert.ok(parseSowing("Wheat", { ...raw, area }, NOW).errors.area, area);
});

test("the Crop Growth date wins only for the same crop", () => {
  const sowing = { Paddy: { date: "2026-06-20" } };
  assert.equal(sowingDateOf("Paddy", { crop: "Paddy", date: "2026-07-01" }, sowing), "2026-07-01");
  assert.equal(sowingDateOf("Paddy", { crop: "Cotton", date: "2026-07-01" }, sowing), "2026-06-20");
  assert.equal(sowingDateOf("Wheat", { crop: "Cotton", date: "2026-07-01" }, sowing), null);
});

test("field notes are checked, kept per crop and shown newest first", () => {
  const make = (over) => makeEntry({ crop: "Paddy", date: "2026-12-10", signs: [], note: "", ...over }, NOW);
  assert.ok(make({}).error);
  assert.ok(make({ signs: ["made-up"] }).error);
  assert.ok(make({ note: "x", date: "2026-12-16" }).error);
  assert.deepEqual(make({ signs: ["insects", "yellow"] }).entry.signs, ["yellow", "insects"]);
  assert.equal(make({ note: "a".repeat(999) }).entry.note.length, 300);
  const log = [{ id: 1, crop: "Paddy", date: "2026-12-01" }, { id: 2, crop: "Wheat", date: "2026-12-09" }, { id: 3, crop: "Paddy", date: "2026-12-05" }];
  assert.deepEqual(entriesOf(log, "Paddy").map((e) => e.id), [3, 1]);
  assert.deepEqual(entriesOf(null, "Paddy"), []);
});

test("the harvest window uses the typical crop length", () => {
  assert.deepEqual(JOURNEY_CROPS.map(cropDays), [[120, 140], [110, 125], [300, 365]]);
  // The older "expected harvest" on Crop Growth falls inside the same window.
  for (const crop of JOURNEY_CROPS) {
    const [min, max] = cropDays(crop);
    assert.ok(min <= STAGE_END_DAYS[crop][3] && STAGE_END_DAYS[crop][3] <= max, crop);
  }
  const w = harvestWindow("Wheat", "2026-11-05", NOW);
  assert.deepEqual(w, { from: "2027-02-23", to: "2027-03-10", daysLeft: 70, rainFrom: "2027-02-16", phase: "before" });
  const phase = (iso) => harvestWindow("Wheat", iso, NOW).phase;
  assert.equal(phase("2026-08-27"), "now"); // day 110
  assert.equal(phase("2026-08-12"), "now"); // day 125
  assert.equal(phase("2026-08-11"), "after");
});

test("a harvest plan needs a sensible date", () => {
  assert.equal(planError("2027-03-01", "2026-11-05", NOW), null);
  assert.equal(planError("2026-12-01", "2026-11-05", NOW), null);
  assert.ok(planError("", null, NOW));
  assert.ok(planError("2026-11-05", "2026-11-05", NOW));
  assert.ok(planError("2036-03-01", null, NOW));
  assert.ok(planError("2016-03-01", null, NOW));
});

test("water and fertilizer records are checked and kept as written", () => {
  const make = (over) => makeRecord({ crop: "Paddy", date: "2026-12-10", kind: "fertilizer", what: " Urea ", amount: "1 bag", ...over }, NOW);
  assert.deepEqual(make({}).entry, { id: NOW, crop: "Paddy", date: "2026-12-10", kind: "fertilizer", what: "Urea", amount: "1 bag" });
  assert.equal(make({ kind: "water" }).entry.what, "");
  for (const bad of [{ kind: "" }, { kind: "x" }, { date: "" }, { date: "2026-12-16" }]) assert.ok(make(bad).error);
  const latest = latestByKind(entriesOf([{ ...make({}).entry, id: 1 }, { ...make({ date: "2026-12-12" }).entry, id: 2 }], "Paddy"));
  assert.equal(latest.fertilizer.id, 2);
  assert.equal(latest.water, undefined);
});

test("all text on these pages has Hindi and Kannada", () => {
  const keys = new Set(allChecklistItems());
  SIGNS.forEach(([, label]) => keys.add(label));
  Object.values(SOWING_METHODS).flat().forEach(([, label]) => keys.add(label));
  Object.values(OFFICIAL_NOTES).flatMap((topics) => Object.values(topics).flat()).forEach(([text]) => keys.add(text));
  [...KINDS, ...METHODS].forEach(([, label]) => keys.add(label));
  ["Choose what you gave.", "That date is too far ahead. Check the year.", "That date is too old. Check the year.",
    "The harvest date must be after the sowing date."].forEach((k) => keys.add(k));
  ["Sowing date", "Days since sowing", "Expected harvest", "Saved.", "Record deleted.", "Enter a valid date.", "The date cannot be in the future.",
    "The sowing date cannot be in the future.", "That date is more than a year past harvest. Check the year.", "Tick what you saw or write a note."].forEach((k) => keys.add(k));
  const src = new URL("../src/", import.meta.url);
  const files = ["prepare-land", "sow", "monitor", "water-nutrients", "plan-harvest"].flatMap((f) => readdirSync(new URL(`features/${f}/`, src)).map((n) => `features/${f}/${n}`));
  for (const f of [...files, "OfficialNotes", "NeedsCrop", "RainAhead", "Checklist", "LogList"].map((f) => (f.includes("/") ? f : `components/lifecycle/${f}.jsx`))) {
    for (const m of readFileSync(new URL(f, src), "utf8").matchAll(/\bt\("([^"]+)"/g)) keys.add(m[1]);
  }
  for (const lang of ["hi", "kn"]) assert.deepEqual([...keys].filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});

function allChecklistItems() {
  const out = new Set();
  for (const crop of JOURNEY_CROPS) for (const hasSoilTest of [true, false]) {
    for (const id of ["water", "machines", "manure", "workers"]) for (const value of optionsOf(id)) {
      for (const item of buildChecklist({ crop, resources: { [id]: value }, hasSoilTest })) out.add(item.text);
      for (const item of harvestChecklist(crop, { [id]: value })) out.add(item.text);
    }
  }
  return [...out];
}
