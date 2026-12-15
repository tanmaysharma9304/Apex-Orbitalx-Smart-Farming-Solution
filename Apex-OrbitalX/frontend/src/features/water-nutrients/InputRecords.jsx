import { useState } from "react";
import LogList from "../../components/lifecycle/LogList";
import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { entriesOf } from "../../lib/log";
import { daysSince } from "../../lib/sowing";
import { KINDS, MAX_TEXT, RECORDS_KEY, latestByKind, makeRecord } from "./records";

const NOTHING = { error: "", message: "" };

// The farmer's record of watering, fertilizer and manure.
function InputRecords({ crop }) {
  const { t } = useLanguage();
  const [log, setLog] = useFarmerStorage(RECORDS_KEY, null);
  const [now] = useState(() => Date.now());
  const today = toISODate(now);
  const empty = { date: today, kind: "", what: "", amount: "" };
  const [raw, setRaw] = useState(empty);
  const [result, setResult] = useState(NOTHING);
  const entries = entriesOf(log, crop);
  const latest = latestByKind(entries);

  const change = (id) => (e) => {
    setRaw({ ...raw, [id]: e.target.value });
    setResult(NOTHING);
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const { error, entry } = makeRecord({ crop, ...raw }, Date.now());
    if (error) {
      setResult({ error, message: "" });
      return;
    }
    setLog([...(Array.isArray(log) ? log : []), entry]);
    setRaw(empty);
    setResult({ error: "", message: "Saved." });
  };
  const remove = (id) => {
    setLog(log.filter((e) => e.id !== id));
    setResult({ error: "", message: "Record deleted." });
  };
  const ago = (entry) => {
    if (!entry) return t("No record");
    const days = daysSince(entry.date, now);
    return days === 0 ? t("Today") : days === 1 ? t("Yesterday") : t("{n} days ago", { n: days });
  };

  return (
    <>
      <form className="panel" onSubmit={onSubmit} noValidate>
        <div className="ph">
          <h3 className="s">{t("What did you give your field?")}</h3>
          <DataBadge kind="input" />
        </div>
        <div className="g2 form-grid">
          <div className="field">
            <label htmlFor="in_kind">{t("Type")} *</label>
            <select id="in_kind" required value={raw.kind} onChange={change("kind")}>
              <option value="">{t("Select")}</option>
              {KINDS.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="in_date">{t("Date")} *</label>
            <input id="in_date" type="date" required max={today} value={raw.date} onChange={change("date")} />
          </div>
          {raw.kind !== "" && raw.kind !== "water" && (
            <div className="field">
              <label htmlFor="in_what">{t("Name (optional)")}</label>
              <input id="in_what" type="text" maxLength={MAX_TEXT} autoComplete="off" value={raw.what} onChange={change("what")} />
            </div>
          )}
          <div className="field">
            <label htmlFor="in_amount">{t("How much? (optional)")}</label>
            <input id="in_amount" type="text" maxLength={MAX_TEXT} autoComplete="off" value={raw.amount} onChange={change("amount")} />
          </div>
        </div>
        {result.error && <p className="form-error" role="alert">{t(result.error)}</p>}
        <div className="form-actions"><button type="submit" className="btn">{t("Save")}</button></div>
        <p role="status" className="small-note soil-saved">{result.message && t(result.message)}</p>
      </form>

      <Panel icon="book" title={t("My water and fertilizer record")}>
        <dl className="facts">
          {KINDS.map(([kind, label]) => <div key={kind}><dt>{t("Last: {what}", { what: t(label) })}</dt><dd>{ago(latest[kind])}</dd></div>)}
        </dl>
        <LogList
          entries={entries}
          empty={t("Nothing recorded for this crop yet.")}
          lines={(e) => [t(KINDS.find(([id]) => id === e.kind)?.[1] ?? ""), [e.what, e.amount].filter(Boolean).join(", ")]}
          onDelete={remove}
        />
        <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
      </Panel>
    </>
  );
}

export default InputRecords;
