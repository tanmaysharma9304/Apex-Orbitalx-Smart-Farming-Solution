import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { dateError } from "../../lib/sowing";

// One question: when did you sow?
function SowingDate({ crop, date, onSave, onCancel }) {
  const { t } = useLanguage();
  const [now] = useState(() => Date.now());
  const [raw, setRaw] = useState(date || "");
  const [tried, setTried] = useState(false);
  const problem = dateError(crop, raw, now);
  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (!problem) onSave(raw);
  };
  return (
    <form className="sow-date" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="dl_date">{t("When did you sow or plant?")}</label>
        <input id="dl_date" type="date" max={toISODate(now)} value={raw} onChange={(e) => setRaw(e.target.value)}
          aria-invalid={tried && !!problem} aria-describedby={tried && problem ? "dl_date_error" : undefined} />
        {tried && problem && <small className="form-error" id="dl_date_error">{t(problem)}</small>}
      </div>
      <button type="submit" className="btn">{t("Save")}</button>
      {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>{t("Cancel")}</button>}
    </form>
  );
}

export default SowingDate;
