import { useState } from "react";
import LogList from "../../components/lifecycle/LogList";
import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { entriesOf } from "../../lib/log";
import { LOG_KEY, MAX_NOTE, SIGNS, makeEntry } from "./notes";

const NOTHING = { error: "", message: "" };

// A diary of what the farmer sees. Saved per farmer in this browser.
function FieldLog({ crop }) {
  const { t } = useLanguage();
  const [log, setLog] = useFarmerStorage(LOG_KEY, null);
  const [today] = useState(() => toISODate(Date.now()));
  const [raw, setRaw] = useState({ date: today, signs: [], note: "" });
  const [result, setResult] = useState(NOTHING);
  const entries = entriesOf(log, crop);

  const change = (part) => {
    setRaw({ ...raw, ...part });
    setResult(NOTHING);
  };
  const toggle = (id) =>
    change({ signs: raw.signs.includes(id) ? raw.signs.filter((s) => s !== id) : [...raw.signs, id] });
  const onSubmit = (e) => {
    e.preventDefault();
    const { error, entry } = makeEntry({ crop, ...raw }, Date.now());
    if (error) {
      setResult({ error, message: "" });
      return;
    }
    setLog([...(Array.isArray(log) ? log : []), entry]);
    setRaw({ date: today, signs: [], note: "" });
    setResult({ error: "", message: "Saved." });
  };
  const remove = (id) => {
    setLog(log.filter((e) => e.id !== id));
    setResult({ error: "", message: "Record deleted." });
  };

  return (
    <>
      <form className="panel" onSubmit={onSubmit} noValidate>
        <div className="ph">
          <h3 className="s">{t("What did you see in your field?")}</h3>
          <DataBadge kind="input" />
        </div>
        <fieldset className="signs">
          <legend>{t("Tick everything you saw")}</legend>
          {SIGNS.map(([id, label]) => (
            <label key={id}>
              <input type="checkbox" checked={raw.signs.includes(id)} onChange={() => toggle(id)} />
              <span>{t(label)}</span>
            </label>
          ))}
        </fieldset>
        <div className="g2 g2-auto">
          <div className="field">
            <label htmlFor="fl_date">{t("Date")}</label>
            <input id="fl_date" type="date" max={today} value={raw.date} onChange={(e) => change({ date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="fl_note">{t("Note (optional)")}</label>
            <textarea id="fl_note" rows={2} maxLength={MAX_NOTE} value={raw.note} onChange={(e) => change({ note: e.target.value })} />
          </div>
        </div>
        {result.error && <p className="form-error" role="alert">{t(result.error)}</p>}
        <div className="form-actions"><button type="submit" className="btn">{t("Save")}</button></div>
        <p role="status" className="small-note soil-saved">{result.message && t(result.message)}</p>
      </form>

      <Panel icon="book" title={t("My field notes")}>
        <LogList
          entries={entries}
          empty={t("No field notes for this crop yet.")}
          lines={(e) => [SIGNS.filter(([id]) => e.signs.includes(id)).map(([, label]) => t(label)).join(", "), e.note]}
          onDelete={remove}
        />
        <p className="muted small-note">
          {t("The app does not identify pests or diseases. If something looks wrong, show it to your Raitha Samparka Kendra or call the Kisan Call Centre on 1800-180-1551.")}{" "}
          {t("Saved only in this browser on this device.")}
        </p>
      </Panel>
    </>
  );
}

export default FieldLog;
