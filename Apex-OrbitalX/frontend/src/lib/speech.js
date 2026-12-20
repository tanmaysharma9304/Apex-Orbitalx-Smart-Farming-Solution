// Listening and reading aloud with what the browser offers (Web Speech API).
// No package and no key. Many computers have no Hindi or Kannada voice: then
// the server makes the sound (services/assistant.js) and playSound plays it. Chrome sends the voice to Google to turn it into text.
export const SPEECH_LOCALES = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

const Recognition = () => (typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export const canListen = () => Boolean(Recognition());

// The language of an answer, from its script: the farmer may ask in another
// language than the app's.
export function scriptOf(text) {
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  return /[\u0900-\u097F]/.test(text) ? "hi" : "en";
}

export const LISTEN_ERRORS = {
  "not-allowed": "The microphone is blocked. Allow it in your browser settings, or type your question.",
  "service-not-allowed": "The microphone is blocked. Allow it in your browser settings, or type your question.",
  "audio-capture": "No microphone was found. Type your question.",
  network: "Voice needs the internet. Type your question.",
  "language-not-supported": "This browser cannot listen in this language. Type your question.",
  "no-speech": "I did not hear anything. Tap the microphone and speak again.",
  other: "I could not hear that. Try again, or type your question.",
};

// Listens for one question. onText(text) while speaking; onEnd({ text } or { error }) once.
// Returns a function that stops listening and keeps what was heard.
export function listen(lang, { onText, onEnd }) {
  const rec = new (Recognition())();
  rec.lang = SPEECH_LOCALES[lang];
  rec.interimResults = true;
  let text = "";
  let error = "";
  rec.onresult = (e) => {
    text = Array.from(e.results, (r) => r[0].transcript).join(" ").trim();
    onText(text);
  };
  rec.onerror = (e) => { if (e.error !== "aborted") error = LISTEN_ERRORS[e.error] ?? LISTEN_ERRORS.other; };
  rec.onend = () => onEnd(text ? { text } : { error });
  try {
    rec.start();
  } catch {
    onEnd({ error: LISTEN_ERRORS.other });
    return () => {};
  }
  return () => rec.stop();
}

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
synth()?.getVoices(); // browsers load the list only after the first call

// One player for all answers. Phones let it play later only if it was started
// once by a tap: unlockSound is called from the tap.
let player = null;
let soundUrl = "";
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
export function unlockSound() {
  if (player || typeof Audio === "undefined") return;
  player = new Audio(SILENCE);
  player.play().catch(() => {});
}
export function playSound(blob) {
  stopSpeaking();
  player ??= new Audio();
  soundUrl = URL.createObjectURL(blob);
  player.src = soundUrl;
  return player.play();
}

let attempt = 0; // counts up on every stop, so that a late failure is ignored
export function stopSpeaking() {
  attempt++;
  synth()?.cancel();
  player?.pause();
  if (soundUrl) URL.revokeObjectURL(soundUrl);
  soundUrl = "";
}

// A voice on this device comes first, then an online one of the browser (Chrome
// has Hindi, Edge also Kannada). Android writes "kn_IN", others "kn-IN".
export function voiceFor(voices, lang) {
  const fit = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  return fit.find((v) => v.localService !== false) ?? fit[0] ?? null;
}

// Short pieces: Chrome stops in the middle of a long text.
export const sentences = (text) => (text.match(/[^\n]+?(?:[.!?।](?=\s|$)|$)/gm) ?? []).map((s) => s.trim()).filter(Boolean);

const START_WITHIN = 3000; // ms. An online voice can stay silent without any error.
let speaking = []; // Chrome drops the events of utterances nobody holds

// Returns false when the browser has no voice for the language. onFail() is
// called when it has one but no sound starts.
export function speak(text, onFail) {
  const s = synth();
  if (!s) return false;
  stopSpeaking();
  const lang = scriptOf(text);
  const voice = voiceFor(s.getVoices(), lang);
  if (!voice) return false;
  const mine = attempt;
  let started = false;
  const fail = () => {
    if (started || mine !== attempt) return;
    stopSpeaking();
    onFail?.();
  };
  speaking = sentences(text).map((part) => {
    const words = new SpeechSynthesisUtterance(part);
    words.lang = SPEECH_LOCALES[lang];
    words.voice = voice;
    words.rate = 0.95;
    words.onstart = () => { started = true; };
    words.onerror = fail;
    return words;
  });
  speaking.forEach((words) => s.speak(words));
  setTimeout(fail, START_WITHIN);
  return true;
}
