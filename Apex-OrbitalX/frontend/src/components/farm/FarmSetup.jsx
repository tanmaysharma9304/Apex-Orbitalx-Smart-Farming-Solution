import { useRef, useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { useSoilPh } from "../../hooks/useSoilPh";
import { JOURNEY_CROPS } from "../../config/lifecycle";
import { CROPS, pick } from "../../data/crops";
import { AMOUNT_QUESTIONS, EMPTY_FARM, FARM_STEPS, MAX_MONTHS, MONTH_CHOICES, RESOURCE_QUESTIONS, addMonths, parseFarm, startOf, startValue } from "../../lib/farm";
import { MAX_NAME } from "../../lib/fields";
import { monthYear } from "../../lib/format";
import { locate } from "../../lib/geolocate";
import { assessAll, cropTiming, suggestPlans } from "../../lib/suitability";
import { CropNeeds } from "../recommend/Needs";
import PlanList from "../recommend/PlanList";
import SowDate from "../recommend/SowDate";
import Icon from "../ui/Icon";
import FarmMap from "./FarmMap";

// A farm saved before a question was added opens at the step with the new question.
const firstStep = (farm) => {
  const { errors } = parseFarm(farm);
  return farm ? Math.max(0, FARM_STEPS.findIndex((s) => s.fields.some((id) => errors[id]))) : 0;
};

// Four short steps. Nothing is saved until the last one.
function FarmSetup({ farm, name: savedName = "", onSave, onCancel }) {
  const { t, lang, locale } = useLanguage();
  const ph = useSoilPh();
  const [now] = useState(() => new Date());
  const [raw, setRaw] = useState({ ...EMPTY_FARM, ...farm });
  const [name, setName] = useState(savedName);
  const [index, setIndex] = useState(() => firstStep(farm));
  const [tried, setTried] = useState(false);
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState("");
  const form = useRef(null);
  const heading = useRef(null);

  const step = FARM_STEPS[index];
  const last = index === FARM_STEPS.length - 1;
  const { errors, farm: ready } = parseFarm(raw);
  const bad = step.fields.filter((id) => errors[id]);
  const put = (id, value) => setRaw((current) => ({ ...current, [id]: value }));
  const error = (id) => tried && errors[id] && <small className="form-error" id={`fm_${id}_error`}>{t(errors[id])}</small>;

  const today = startOf(null, now);
  const start = startOf(raw, now);
  const fits = ready && assessAll(ready, { month: start.month, ph }).filter((r) => r.level !== "LOW");
  const fitWords = { n: raw.months, month: monthYear(start, locale) };

  const goTo = (i) => {
    setIndex(i);
    setTried(false);
    setTimeout(() => heading.current?.focus(), 0);
  };
  const onSubmit = (e) => {
    e.preventDefault();
    if (bad.length) {
      setTried(true);
      form.current.querySelector(`[data-field="${bad[0]}"]`)?.focus();
    } else if (last) onSave(ready, name);
    else goTo(index + 1);
  };
  const findMe = async () => {
    setFinding(true);
    setProblem("");
    try {
      put("place", await locate());
    } catch (err) {
      setProblem(err.message);
    }
    setFinding(false);
  };

  return (
    <form ref={form} className="panel setup" onSubmit={onSubmit} noValidate>
      <ol className="setup-steps">
        {FARM_STEPS.map((s, i) => (
          <li key={s.id} className={i < index ? "done" : i === index ? "now" : ""} aria-current={i === index ? "step" : undefined}>
            <span>{i < index ? <Icon name="check" /> : i + 1}</span>{t(s.short)}
          </li>
        ))}
      </ol>
      <h3 className="setup-title" tabIndex={-1} ref={heading}>{t(step.title)}</h3>

      {step.id === "place" && (
        <>
          <button type="button" className="btn big" data-field="place" onClick={findMe} disabled={finding}>
            <Icon name="pin" />{finding ? t("Finding your location…") : t("Use my location")}
          </button>
          <p className="stage-text setup-or">{t("Or tap your farm on the map. Drag to move the map.")}</p>
          <FarmMap place={raw.place} onPick={(place) => { setProblem(""); put("place", place); }} />
          <p role="status" className="setup-place">
            {raw.place && <><Icon name="check" />{t("Marked: {lat}, {lng}", { lat: raw.place.lat.toFixed(5), lng: raw.place.lng.toFixed(5) })}</>}
          </p>
          {problem && <small className="form-error" role="alert">{t(problem)}</small>}
          {(tried || raw.place) && errors.place && <small className="form-error" role="alert">{t(errors.place)}</small>}
        </>
      )}

      {step.id === "resources" && (
        <>
        {RESOURCE_QUESTIONS.map((q) => (
        <fieldset key={q.id} className="choice">
          <legend><Icon name={q.icon} />{t(q.label)}</legend>
          <div className="choice-row">
            {q.options.map(([value, label, help], i) => (
              <label key={value} className={raw[q.id] === value ? "on" : ""}>
                <input type="radio" name={`fm_${q.id}`} value={value} checked={raw[q.id] === value} data-field={i === 0 ? q.id : undefined}
                  aria-describedby={tried && errors[q.id] ? `fm_${q.id}_error` : undefined} onChange={() => put(q.id, value)} />
                <span><b>{t(label)}</b>{help && <small>{t(help)}</small>}</span>
              </label>
            ))}
          </div>
          {error(q.id)}
        </fieldset>
        ))}
        <h4 className="setup-sub">{t("What each crop needs on {n} acres", { n: Number(raw.acres).toLocaleString(locale) })}</h4>
        <CropNeeds crops={JOURNEY_CROPS} acres={raw.acres} />
        <h4 className="setup-sub">{t("What you have for this field")}</h4>
        <div className="amounts">
          {AMOUNT_QUESTIONS.map((q) => (
            <div key={q.id} className="field big-field">
              <label htmlFor={`fm_${q.id}`}><Icon name={q.icon} />{t(q.label)}</label>
              <div className="with-unit">
                <input id={`fm_${q.id}`} data-field={q.id} type="number" inputMode="decimal" min="0" step="any" value={raw[q.id]}
                  aria-invalid={tried && !!errors[q.id]} aria-describedby={tried && errors[q.id] ? `fm_${q.id}_error` : undefined}
                  onChange={(e) => put(q.id, e.target.value)} />
                <span aria-hidden="true">{t(q.unit)}</span>
              </div>
              {error(q.id)}
            </div>
          ))}
        </div>
        <p className="muted small-note">{t("Write 0 if you have none. Count all kinds of fertilizer together.")}</p>
        </>
      )}

      {step.id === "land" && (
        <>
        <div className="field big-field">
          <label htmlFor="fm_acres">{t("Land in acres")}</label>
          <input id="fm_acres" data-field="acres" type="number" inputMode="decimal" min="0" step="any" value={raw.acres}
            aria-invalid={tried && !!errors.acres} aria-describedby={tried && errors.acres ? "fm_acres_error" : undefined}
            onChange={(e) => put("acres", e.target.value)} />
          {error("acres")}
          <small className="muted">{t("1 acre is 40 guntas.")}</small>
        </div>
        <div className="field big-field name-field">
          <label htmlFor="fm_name">{t("Field name (optional)")}</label>
          <input id="fm_name" type="text" autoComplete="off" maxLength={MAX_NAME} value={name} placeholder={t("For example: Near the canal")}
            onChange={(e) => setName(e.target.value)} />
        </div>
        </>
      )}

      {step.id === "time" && (
        <>
          <PlanList plans={suggestPlans(raw, today, { ph })} chosen={{ start, months: Number(raw.months) }}
            onPick={(plan) => setRaw((current) => ({ ...current, ...plan }))} />
          <h4 className="setup-sub">{t("Or choose yourself")}</h4>
          <div className="field big-field">
            <label htmlFor="fm_start">{t("Start month")}</label>
            <select id="fm_start" value={startValue(start)} onChange={(e) => put("start", e.target.value === startValue(today) ? "" : e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => addMonths(today, i)).map((m) => <option key={startValue(m)} value={startValue(m)}>{monthYear(m, locale)}</option>)}
            </select>
          </div>
          <div className="month-row" role="group" aria-label={t("Months")}>
            {MONTH_CHOICES.map((n) => (
              <button key={n} type="button" aria-pressed={Number(raw.months) === n} onClick={() => put("months", n)}>
                <b>{n}</b>{t("months")}
              </button>
            ))}
          </div>
          <div className="field big-field">
            <label htmlFor="fm_months">{t("Or write the months")}</label>
            <input id="fm_months" data-field="months" type="number" inputMode="numeric" min="1" max={MAX_MONTHS} step="1" value={raw.months}
              aria-invalid={tried && !!errors.months} aria-describedby={tried && errors.months ? "fm_months_error" : undefined}
              onChange={(e) => put("months", e.target.value)} />
            {error("months")}
          </div>
          <p role="status" className={`fit-now ${fits?.length ? "good" : "bad"}`}>
            {fits && (fits.length > 0 ? (
              <><Icon name="check" /><span>{t("For {n} months from {month}, these can fit:", fitWords)} <b>{fits.map((r) => pick(CROPS.find((c) => c.id === r.crop).names, lang)).join(", ")}</b></span></>
            ) : <><Icon name="alert" /><span>{t("No crop fits {n} months from {month}. Pick one of the times above.", fitWords)}</span></>)}
          </p>
          {fits && fits.map((r) => <SowDate key={r.crop} crop={r.crop} sow={cropTiming(r.crop, start).sow} name={pick(CROPS.find((c) => c.id === r.crop).names, lang)} />)}
        </>
      )}

      <div className="setup-move">
        {index > 0 && <button type="button" className="btn ghost" onClick={() => goTo(index - 1)}>{t("Back")}</button>}
        {index === 0 && onCancel && <button type="button" className="btn ghost" onClick={onCancel}>{t("Cancel")}</button>}
        <button type="submit" className="btn">{last ? t("Save and see crops") : t("Next")}</button>
      </div>
      <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
    </form>
  );
}

export default FarmSetup;
