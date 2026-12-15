import { useState } from "react";
import DataBadge from "../../components/ui/DataBadge";
import { CROPS, pick } from "../../data/crops";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { EMPTY_SOWING, MAX_AREA, SOWING_KEY, SOWING_METHODS, parseSowing, sowingDateOf } from "../../lib/sowing";

// The farmer's record for one crop. Saving also sets the date used by the
// Crop Growth page, so the farmer enters it only once.
function SowingRecordForm({ crop }) {
  const { t, lang, locale } = useLanguage();
  const [now] = useState(() => Date.now());
  const [saved, setSaved] = useFarmerStorage(SOWING_KEY, null);
  const [growth, setGrowth] = useFarmerStorage("growth", null);
  const [raw, setRaw] = useState({
    ...EMPTY_SOWING, ...saved?.[crop], date: sowingDateOf(crop, growth, saved) || "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");

  const { errors, record } = parseSowing(crop, raw, now);
  const shown = submitted ? errors : {};
  const name = (id) => pick(CROPS.find((c) => c.id === id)?.names || [id], lang);
  const change = (id) => (e) => {
    setRaw({ ...raw, [id]: e.target.value });
    setMessage("");
  };
  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    setSaved({ ...saved, [crop]: record });
    setGrowth({ crop, date: record.date });
    setMessage("Saved.");
  };
  const onDelete = () => {
    const rest = { ...saved };
    delete rest[crop];
    setSaved(Object.keys(rest).length ? rest : null);
    if (growth?.crop === crop) setGrowth(null);
    setRaw(EMPTY_SOWING);
    setSubmitted(false);
    setMessage("Record deleted.");
  };

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <div className="ph">
        <h3 className="s">{t("My sowing record")}</h3>
        <DataBadge kind="input" />
      </div>
      <div className="g2 form-grid">
        <div className="field">
          <label htmlFor="sw_date">{t("Sowing date")} *</label>
          <input id="sw_date" type="date" required max={toISODate(now)} value={raw.date} onChange={change("date")}
            aria-invalid={!!shown.date} aria-describedby={shown.date ? "sw_date_error" : undefined} />
          {shown.date && <small className="form-error" id="sw_date_error">{t(shown.date)}</small>}
        </div>
        <div className="field">
          <label htmlFor="sw_method">{t("How did you sow?")}</label>
          <select id="sw_method" value={raw.method} onChange={change("method")}>
            <option value="">{t("Select")}</option>
            {SOWING_METHODS[crop].map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sw_variety">{t("Variety")}</label>
          <input id="sw_variety" type="text" maxLength={60} autoComplete="off" value={raw.variety} onChange={change("variety")} />
        </div>
        <div className="field">
          <label htmlFor="sw_area">{t("Area sown")}</label>
          <div className="with-unit">
            <input id="sw_area" type="number" inputMode="decimal" min="0" max={MAX_AREA} step="any"
              value={raw.area} onChange={change("area")}
              aria-invalid={!!shown.area} aria-describedby={shown.area ? "sw_area_error" : undefined} />
            <select aria-label={t("Unit")} value={raw.areaUnit} onChange={change("areaUnit")}>
              <option value="acres">{t("acres")}</option>
              <option value="hectares">{t("hectares")}</option>
            </select>
          </div>
          {shown.area && (
            <small className="form-error" id="sw_area_error">
              {t("Enter a number above 0, up to {max}.", { max: MAX_AREA.toLocaleString(locale) })}
            </small>
          )}
        </div>
      </div>
      {growth && growth.crop !== crop && (
        <p className="small-note">
          <b>{t("The Crop Growth page now follows {old}. Saving will change it to {crop}.", { old: name(growth.crop), crop: name(crop) })}</b>
        </p>
      )}
      <p className="muted small-note">
        {t("Only the date is needed. Crop Growth and Monitor Crop use it.")}{" "}
        {t("Saved only in this browser on this device.")}
      </p>
      <div className="form-actions">
        <button type="submit" className="btn">{t("Save")}</button>
        {saved?.[crop] && (
          <button type="button" className="btn ghost" onClick={onDelete}>{t("Delete record")}</button>
        )}
      </div>
      <p role="status" className="small-note soil-saved">{message && t(message)}</p>
    </form>
  );
}

export default SowingRecordForm;
