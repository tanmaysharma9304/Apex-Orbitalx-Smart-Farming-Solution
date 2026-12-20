import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useFarm } from "../../context/FarmContext";
import { useForecast } from "../../context/ForecastContext";
import { useJourney } from "../../context/JourneyContext";
import { useSoilPh } from "../../hooks/useSoilPh";
import { useSowing } from "../../hooks/useSowing";
import { useLanguage } from "../../i18n/LanguageContext";
import { buildAlerts } from "../../lib/alerts";
import { assistantFacts } from "../../lib/assistantFacts";
import { canListen, listen, playSound, speak, stopSpeaking, unlockSound } from "../../lib/speech";
import { askAssistant, fetchSpeech } from "../../services/assistant";
import Icon from "../ui/Icon";

const IDEAS = ["What should I do today?", "When should I sow?", "How much fertilizer do I need?", "Will it rain this week?", "How much money do I need?"];
const MAX_QUESTION = 500;

// A round button on every page. It opens a chat where the farmer can speak or
// type; answers can be read aloud. The chat is kept only until the page closes.
function Assistant({ hidden }) {
  const { t, lang } = useLanguage();
  const { token, expireSession } = useAuth();
  const { farm } = useFarm();
  const { crop } = useJourney();
  const { date } = useSowing(crop);
  const { data, risks } = useForecast();
  const ph = useSoilPh();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [raw, setRaw] = useState("");
  const [status, setStatus] = useState("idle"); // idle | listening | thinking
  const [problem, setProblem] = useState("");
  const [aloud, setAloud] = useState(true);
  const [preparing, setPreparing] = useState(false); // the server is making the voice
  const log = useRef(null);
  const fab = useRef(null);
  const box = useRef(null);
  const request = useRef(null);
  const stopListening = useRef(null);
  const speech = useRef({}); // { request, text, sound }: "Listen again" must not ask twice
  const live = useRef(false); // false: ignore what a closed chat still hears

  const quiet = () => {
    speech.current.request?.abort();
    setPreparing(false);
    stopSpeaking();
  };
  const close = () => {
    live.current = false;
    stopListening.current?.();
    request.current?.abort();
    quiet();
    setStatus("idle");
    setOpen(false);
    setTimeout(() => fab.current?.focus(), 0);
  };
  const show = () => {
    live.current = true;
    setProblem("");
    setOpen(true);
  };

  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, status]);
  useEffect(() => () => {
    live.current = false;
    stopListening.current?.();
    request.current?.abort();
    speech.current.request?.abort();
    stopSpeaking();
  }, []);

  // The browser's own voice if it has one for this language, else the server's.
  const readAloud = (text) => {
    quiet();
    setProblem("");
    if (!speak(text, () => live.current && serverVoice(text))) serverVoice(text);
  };
  const serverVoice = async (text) => {
    const controller = new AbortController();
    const kept = speech.current.text === text ? speech.current.sound : null;
    speech.current = { request: controller, text, sound: kept };
    try {
      if (!kept) {
        setPreparing(true);
        speech.current.sound = await fetchSpeech(text, { token, signal: controller.signal });
      }
      if (!controller.signal.aborted) await playSound(speech.current.sound);
    } catch (err) {
      if (controller.signal.aborted) return;
      setProblem(err.name === "NotAllowedError" ? "Tap Listen again to hear the answer." : "The voice is not available right now. Please read the answer.");
    }
    if (!controller.signal.aborted) setPreparing(false);
  };

  const send = async (words) => {
    const question = words.trim().slice(0, MAX_QUESTION);
    if (!question || status === "thinking") return;
    unlockSound();
    quiet();
    setProblem("");
    setRaw("");
    setStatus("thinking");
    const before = messages;
    setMessages([...before, { role: "farmer", text: question }]);
    const controller = new AbortController();
    request.current = controller;
    try {
      const facts = assistantFacts({ farm, crop, date, forecast: data, alerts: buildAlerts(risks, data?.days), ph, now: Date.now() });
      const { answer, checked } = await askAssistant(question, { token, signal: controller.signal, lang, facts, messages: before });
      setMessages([...before, { role: "farmer", text: question }, { role: "assistant", text: answer, safe: !checked }]);
      if (aloud) readAloud(answer);
    } catch (err) {
      setMessages(before);
      setRaw(question); // nothing is lost: the farmer can send it again
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) expireSession();
      else if (err instanceof ApiError && err.status === 429) setProblem("Too many questions for now. Please try again later.");
      else setProblem("The assistant cannot answer right now. Please try again.");
    }
    setStatus("idle");
  };

  const onMic = () => {
    if (status === "listening") {
      stopListening.current?.();
      return;
    }
    unlockSound();
    quiet();
    setProblem("");
    setRaw("");
    setStatus("listening");
    stopListening.current = listen(lang, {
      onText: (text) => live.current && setRaw(text),
      onEnd: ({ text, error }) => {
        if (!live.current) return;
        setStatus("idle");
        if (text) send(text);
        else if (error) setProblem(error);
      },
    });
  };

  if (!open) {
    return hidden ? null : (
      <button type="button" className="ask-fab" ref={fab} onClick={show}><Icon name="mic" /><span>{t("Ask")}</span></button>
    );
  }
  const busy = status === "thinking";
  return (
    <section className="ask-box" role="dialog" aria-labelledby="ask-title" tabIndex={-1} ref={box} onKeyDown={(e) => e.key === "Escape" && close()}>
      <header className="ask-head">
        <h2 id="ask-title">{t("Farm assistant")}</h2>
        <button type="button" aria-pressed={aloud} aria-label={t("Read answers aloud")} title={t("Read answers aloud")}
          onClick={() => { if (aloud) quiet(); setAloud(!aloud); }}><Icon name={aloud ? "sound" : "mute"} /></button>
        <button type="button" aria-label={t("Close")} onClick={close}><Icon name="cross" /></button>
      </header>

      <div className="ask-log" ref={log} aria-live="polite">
        <p className="assistant">{t("Namaskara! Ask me about your crop, sowing, fertilizer, money or the weather. Tap the microphone and speak.")}</p>
        {messages.length === 0 && !busy && (
          <div className="ask-ideas">{IDEAS.map((q) => <button key={q} type="button" onClick={() => send(t(q))}>{t(q)}</button>)}</div>
        )}
        {messages.map((m, i) => <p key={i} className={`${m.role}${m.safe ? " safe" : ""}`}>{m.text}</p>)}
        {!busy && messages.at(-1)?.role === "assistant" && (
          <button type="button" className="link again" onClick={() => readAloud(messages.at(-1).text)}><Icon name="sound" />{t("Listen again")}</button>
        )}
        <p className="ask-note">
          {t("An AI writes these answers and can be wrong. Check with your Raitha Samparka Kendra before you spend money or spray.")}{" "}
          {t("Your question and your farm answers go to Google. Your name, phone number and field location do not. Never say a password or OTP.")}{" "}
          {canListen() && t("In some browsers your voice also goes to Google to become text.")}
        </p>
      </div>

      <p className={`ask-state${problem ? " bad" : ""}`} role="status">
        {problem ? t(problem) : status === "listening" ? t("Listening… speak now") : busy ? t("Thinking…") : preparing ? t("Preparing the voice…") : ""}
      </p>
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); if (status === "idle") send(raw); }}>
        <input type="text" autoComplete="off" maxLength={MAX_QUESTION} value={raw} readOnly={status !== "idle"}
          aria-label={t("Your question")} placeholder={t("Type your question")} onChange={(e) => setRaw(e.target.value)} />
        {raw.trim() && status === "idle" ? (
          <button type="submit" aria-label={t("Send")}><Icon name="arrow" /></button>
        ) : canListen() ? (
          <button type="button" className={status === "listening" ? "listening" : ""} disabled={busy} onClick={onMic}
            aria-label={status === "listening" ? t("Stop listening") : t("Speak your question")}><Icon name={status === "listening" ? "stop" : "mic"} /></button>
        ) : <button type="submit" disabled aria-label={t("Send")}><Icon name="arrow" /></button>}
      </form>
    </section>
  );
}

export default Assistant;
