import { useState } from "react";
import DataBadge from "../../components/ui/DataBadge";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { daysSince } from "../../lib/sowing";
import { METHODS, PLAN_KEY, planError } from "./harvest";

const EMPTY = { date: "", method: "" };

// The farmer's own harvest date. Compared with the usual time, never changed.
function HarvestPlan({ crop, harvest, sowingDate }) {
  const { t, locale } = useLanguage();
  const [now] = useState(() => Date.now());
  const [saved, setSaved] = useFarmerStorage(PLAN_KEY, null);
  const plan = saved?.[crop];
  const [raw, setRaw] = useState({ ...EMPTY, ...plan });
  const [result, setResult] = useState({ error: "", message: "" });

  const change = (id) => (e) => {
    setRaw({ ...raw, [id]: e.target.value });
    setResult({ error: "", message: "" });
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const error = planError(raw.date, sowingDate, now);
    if (error) {
      setResult({ error, message: "" });
      return;
    }
    setSaved({ ...saved, [crop]: raw.method ? raw : { date: raw.date } });
    setResult({ error: "", message: "Saved." });
  };
  const onDelete = () => {
    const rest = { ...saved };
    delete rest[crop];
    setSaved(Object.keys(rest).length ? rest : null);
    setRaw(EMPTY);
    setResult({ error: "", message: "Record deleted." });
  };
  const left = plan ? -daysSince(plan.date, now) : null;
  const early = plan && harvest && plan.date < harvest.from;
  const late = plan && harvest && plan.date > harvest.to;

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <div className="ph">
        <h3 className="s">{t("My harvest plan")}</h3>
        <DataBadge kind="input" />
      </div>
      {plan && (
        <p className="stage-text">
          <b>
            {left > 0 && t("{n} days until your planned harvest.", { n: left.toLocaleString(locale) })}
            {left === 0 && t("Your planned harvest is today.")}
            {left < 0 && t("Your planned harvest date has passed.")}
          </b>{" "}
          {early && t("This is earlier than the usual harvest time.")}
          {late && t("This is later than the usual harvest time.")}
        </p>
      )}
      <div className="g2 g2-auto">
        <div className="field">
          <label htmlFor="hp_date">{t("Planned harvest date")} *</label>
          <input id="hp_date" type="date" required value={raw.date} onChange={change("date")}
            aria-invalid={!!result.error} aria-describedby={result.error ? "hp_error" : undefined} />
          {result.error && <small className="form-error" id="hp_error" role="alert">{t(result.error)}</small>}
        </div>
        <div className="field">
          <label htmlFor="hp_method">{t("How will you cut the crop?")}</label>
          <select id="hp_method" value={raw.method} onChange={change("method")}>
            <option value="">{t("Select")}</option>
            {METHODS.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
          </select>
        </div>
      </div>
      <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
      <div className="form-actions">
        <button type="submit" className="btn">{t("Save")}</button>
        {plan && <button type="button" className="btn ghost" onClick={onDelete}>{t("Delete record")}</button>}
      </div>
      <p role="status" className="small-note soil-saved">{result.message && t(result.message)}</p>
    </form>
  );
}

export default HarvestPlan;
