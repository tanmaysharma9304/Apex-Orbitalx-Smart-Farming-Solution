// Run from frontend/:  node --test tests/lifecycle.test.mjs
// Checks the menu and stage descriptions. Uses only Node's built-in test runner.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { JOURNEY_CROPS, STAGES, findStage } from "../src/config/lifecycle.js";
import { HIDDEN_PAGES, MOVED_PAGES, NAV_GROUPS, NAV_ITEMS, findPage } from "../src/config/navigation.js";
import { CROPS } from "../src/data/crops.js";
import { TRANSLATIONS } from "../src/i18n/translations.js";

const src = new URL("../src/", import.meta.url);
const read = (path) => readFileSync(new URL(path, src), "utf8");

test("there are 8 stages in lifecycle order, with unique page ids", () => {
  assert.deepEqual(STAGES.map((s) => s.id), ["choose-crop", "prepare-land", "sow", "monitor", "water-nutrients", "plan-harvest", "after-harvest", "sell"]);
  const ids = [...NAV_ITEMS, ...HIDDEN_PAGES, ...STAGES].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every address from before the lifecycle menu still opens a page", () => {
  const old = ["home", "today", "crops", "predict", "hazards", "drought", "fields", "irrigation", "growth", "history",
    "soil", "mandi", "profit", "schemes", "advisory", "handbook", "weather", "settings", "profile", "planner"];
  for (const id of old) assert.ok(findPage(id), id);
  for (const [from, to] of Object.entries(MOVED_PAGES)) assert.equal(findPage(from), findStage(to));
  assert.equal(findPage("constructor"), null);
  assert.equal(findPage("nope"), null);
});

test("every page is in exactly one menu group", () => {
  const grouped = Object.values(NAV_GROUPS).flat();
  assert.deepEqual(grouped.map((p) => p.id).sort(), NAV_ITEMS.map((p) => p.id).sort());
});

test("stages link only to pages that already work", () => {
  for (const s of STAGES) for (const use of s.uses) assert.equal(findPage(use.page || use)?.ready, true, `${s.id}: ${use.page || use}`);
});

test("stages are independent: none imports from another stage", () => {
  for (const s of STAGES) {
    assert.ok(existsSync(new URL(`features/${s.id}/Page.jsx`, src)));
    for (const file of readdirSync(new URL(`features/${s.id}/`, src))) {
      for (const other of STAGES) {
        if (other !== s) assert.ok(!read(`features/${s.id}/${file}`).includes(`/${other.id}/`), `${s.id}/${file} -> ${other.id}`);
      }
    }
  }
});

test("the journey covers Paddy, Wheat and Sugarcane", () => {
  assert.deepEqual(JOURNEY_CROPS, ["Paddy", "Wheat", "Sugarcane"]);
  for (const id of JOURNEY_CROPS) assert.ok(CROPS.some((c) => c.id === id));
});

test("all menu and stage text has Hindi and Kannada", () => {
  const keys = new Set(NAV_ITEMS.map((p) => p.label));
  for (const s of STAGES) [s.label, s.about, ...s.planned, ...s.uses.flatMap((u) => u.label || [])].forEach((k) => keys.add(k));
  const files = [...readdirSync(new URL("components/lifecycle/", src)).map((f) => `components/lifecycle/${f}`), "components/layout/Sidebar.jsx", "pages/ComingSoon.jsx"];
  for (const f of files) for (const m of read(f).matchAll(/\bt\([^")]*"([^"]+)"|:\s*t\("([^"]+)"|item\("([^"]+)"/g)) keys.add(m[1] || m[2] || m[3]);
  ["Planned", "DEMONSTRATION DATA"].forEach((k) => keys.add(k));
  for (const lang of ["hi", "kn"]) assert.deepEqual([...keys].filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});
