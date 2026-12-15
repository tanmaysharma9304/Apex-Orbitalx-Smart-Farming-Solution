// Checks the area soil estimate and the farm resources form.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { normalizeAreaSoil } from "../src/lib/areaSoil.js";
import { EMPTY_RESOURCES, RESOURCE_FIELDS, parseResources } from "../src/lib/farmResources.js";

const e = { mean: 7, likelyLow: 5, likelyHigh: 8.9 };
const GOOD = { kind: "area-estimate", fieldTested: false, points: 3, ph: e, clay: e, sand: e, silt: e, texture: "Clay loam", source: "S", licence: "L" };

test("area soil is accepted only when marked as an estimate and complete", () => {
  assert.deepEqual(normalizeAreaSoil(GOOD).ph, { mean: 7, low: 5, high: 8.9 });
  for (const bad of [null, {}, { ...GOOD, fieldTested: true }, { ...GOOD, kind: "test" }, { ...GOOD, ph: { ...e, mean: null } }]) {
    assert.throws(() => normalizeAreaSoil(bad));
  }
});

test("every resource question is optional and empty answers are not saved", () => {
  assert.deepEqual(parseResources(EMPTY_RESOURCES), { errors: {}, values: {} });
  assert.deepEqual(parseResources(null), { errors: {}, values: {} });
});

test("resource answers are checked", () => {
  assert.deepEqual(parseResources({ land: "2.5", landUnit: "hectares", water: "canal" }).values, { land: 2.5, landUnit: "hectares", water: "canal" });
  for (const land of ["0", "-1", "abc", "10001", "Infinity"]) assert.ok(parseResources({ land }).errors.land, land);
  assert.deepEqual(parseResources({ water: "sea" }), { errors: {}, values: {} });
});

test("the form asks for no soil test values", () => {
  const ids = RESOURCE_FIELDS.map((f) => f.id);
  for (const id of ["ph", "n", "p", "k", "oc"]) assert.ok(!ids.includes(id));
});

test("all soil page text has Hindi and Kannada", () => {
  const keys = new Set(["AREA ESTIMATE, NOT YOUR FIELD", "Clay", "Clay loam"]);
  for (const f of RESOURCE_FIELDS) [f.label, ...(f.units || []), ...(f.options || []).map((o) => o[1])].forEach((k) => keys.add(k));
  for (const f of ["components/soil/AreaSoilPanel.jsx", "components/soil/FarmResourcesForm.jsx", "pages/SoilHealthPage.jsx"]) {
    for (const m of readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").matchAll(/\bt\("([^"]+)"/g)) keys.add(m[1]);
  }
  for (const lang of ["hi", "kn"]) assert.deepEqual([...keys].filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});
