// Run from frontend/:  node --test tests/assistant.test.mjs
// The voice assistant: the facts it sends, the request, speech helpers and texts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { assistantFacts } from "../src/lib/assistantFacts.js";
import { LISTEN_ERRORS, canListen, scriptOf, sentences, speak, voiceFor } from "../src/lib/speech.js";
import { assistantRequest } from "../src/services/assistant.js";

const NOW = new Date(2026, 11, 18, 10).getTime();
const FARM = { place: { lat: 15.81234, lng: 76.84321 }, irrigation: "limited", tractor: "none", labour: "none", fertilizer: 200, money: 50000, acres: 2.5, months: 5, start: "2027-06" };
const forecast = { current: {}, days: Array.from({ length: 16 }, (_, i) => ({ date: `2026-12-${18 + i}`, rain: 0, tMax: 30, windMax: 5, rainChance: 0, code: 1 })) };

test("the facts hold the farmer's own numbers, but never the place", () => {
  for (const crop of ["Paddy", "Wheat", "Sugarcane", null]) for (const date of ["2026-11-25", null]) for (const weather of [forecast, null]) {
    const text = assistantFacts({ farm: FARM, crop, date: crop && date, forecast: weather, now: NOW });
    assert.ok(text.length < 9000, `${crop} ${text.length}`); // the server's limit
    for (const part of ["2.5 acres", "urea 265 kg", "Rs 72000", "best date 15 June 2027", "18 December 2026"]) assert.ok(text.includes(part), part);
    for (const secret of ["15.81", "76.84", "undefined", "NaN", "null", "{"]) assert.ok(!text.includes(secret), `${crop}: ${secret}`);
  }
  assert.match(assistantFacts({ farm: FARM, crop: "Paddy", date: "2026-11-25", forecast, now: NOW }), /sown on 25 November 2026, day 23/);
  const empty = assistantFacts({ farm: null, crop: null, date: null, forecast: null, now: NOW });
  assert.match(empty, /not described the field yet/);
  assert.match(empty, /forecast is not available/);
});

test("the request keeps to the server's limits and starts with the farmer", () => {
  const messages = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "assistant" : "farmer", text: "x".repeat(2000), safe: true }));
  const body = assistantRequest("Hi", { lang: "kn", facts: "f".repeat(9999), messages });
  assert.equal(body.facts.length, 9000);
  assert.ok(body.history.length <= 6 && body.history[0].role === "farmer");
  assert.deepEqual(Object.keys(body.history[0]), ["role", "text"]);
  assert.equal(body.history[0].text.length, 1500);
});

test("speech picks the language from the script and never breaks numbers", () => {
  assert.deepEqual(["Namaskara", "नमस्कार 5", "ನಮಸ್ಕಾರ"].map(scriptOf), ["en", "hi", "kn"]);
  assert.deepEqual(sentences("Sow 2.5 acres. Call 1800-180-1551!\nGood"), ["Sow 2.5 acres.", "Call 1800-180-1551!", "Good"]);
  assert.deepEqual(sentences("धान बोएँ। पानी दें।"), ["धान बोएँ।", "पानी दें।"]);
  assert.deepEqual(sentences(""), []);
  assert.equal(voiceFor([{ lang: "en-US" }, { lang: "kn_IN" }], "kn").lang, "kn_IN");
  assert.equal(voiceFor([{ lang: "en-US" }], "kn"), null);
  const online = { lang: "hi-IN", localService: false };
  assert.equal(voiceFor([online, { lang: "hi-IN", localService: true }], "hi").localService, true);
  assert.equal(voiceFor([online], "hi"), online);
  // No voice functions here: they must say so instead of failing.
  assert.equal(canListen(), false);
  assert.equal(speak("Hello"), false);
});

test("the key and Google's address are not in the frontend", () => {
  for (const file of ["services/assistant.js", "components/assistant/Assistant.jsx", "lib/speech.js", "lib/assistantFacts.js"]) {
    assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), /AIza|googleapis|VITE_.*KEY/);
  }
});

test("all assistant texts have Hindi and Kannada", () => {
  const source = readFileSync(new URL("../src/components/assistant/Assistant.jsx", import.meta.url), "utf8");
  const keys = new Set(Object.values(LISTEN_ERRORS));
  for (const m of source.matchAll(/\bt\("([^"]+)"\)|setProblem\("([^"]+)"|[?:] "([A-Z][^"]+\.)"|\? t\("([^"]+)"\) : t\("([^"]+)"\)/g)) m.slice(1).filter(Boolean).forEach((k) => keys.add(k));
  for (const m of source.match(/IDEAS = \[(.*)\]/)[1].matchAll(/"([^"]+)"/g)) keys.add(m[1]);
  assert.ok(keys.size > 28);
  for (const lang of ["hi", "kn"]) assert.deepEqual([...keys].filter((k) => !(k in TRANSLATIONS[lang])), [], lang);
});
