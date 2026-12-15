import { useState } from "react";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { EMPTY_RESOURCES, RESOURCES_KEY, RESOURCE_FIELDS, parseResources } from "../../lib/farmResources";
import DataBadge from "../ui/DataBadge";

// Asks only what a farmer already knows. It gives no advice by itself.
function FarmResourcesForm() {
  const { t, locale } = useLanguage();
  const [saved, setSaved] = useFarmerStorage(RESOURCES_KEY, null);
  const [raw, setRaw] = useState({ ...EMPTY_RESOURCES, ...saved });
  const [message, setMessage] = useState(""); // "" | "saved" | "empty" | "errors"

  const { errors, values } = parseResources(raw);
  const change = (id, value) => {
    setRaw({ ...raw, [id]: value });
    if (message !== "errors") setMessage("");
  };
  const onSubmit = (e) => {
    e.preventDefault();
    if (Object.keys(errors).length) return setMessage("errors");
    if (Object.keys(values).length === 0) return setMessage("empty");
    setSaved(values);
    setMessage("saved");
  };
  const onClear = () => {
    setRaw(EMPTY_RESOURCES);
    setSaved(null);
    setMessage("");
  };

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <div className="ph">
        <h3 className="s">{t("What do you have for farming?")}</h3>
        <DataBadge kind="input" />
      </div>
      <p className="muted small-note soil-intro">{t("Fill in what you know. You can leave any box empty.")}</p>
      <div className="g2 form-grid">
        {RESOURCE_FIELDS.map((f) => {
          const id = `fr_${f.id}`;
          const error = message === "errors" && errors[f.id];
          return (
            <div className="field" key={f.id}>
              <label htmlFor={id}>{t(f.label)} {f.unit && <small className="muted">{f.unit}</small>}</label>
              {f.options ? (
                <select id={id} value={raw[f.id]} onChange={(e) => change(f.id, e.target.value)}>
                  <option value="">{t("Select")}</option>
                  {f.options.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
                </select>
              ) : (
                <div className="with-unit">
                  <input id={id} type="number" inputMode="decimal" min="0" max={f.max} step="any" value={raw[f.id]}
                    aria-invalid={!!error} aria-describedby={error ? `${id}_error` : undefined}
                    onChange={(e) => change(f.id, e.target.value)} />
                  {f.units && (
                    <select aria-label={t("Unit")} value={raw.landUnit} onChange={(e) => change("landUnit", e.target.value)}>
                      {f.units.map((u) => <option key={u} value={u}>{t(u)}</option>)}
                    </select>
                  )}
                </div>
              )}
              {error && <small className="form-error" id={`${id}_error`}>{t("Enter a number above 0, up to {max}.", { max: error.max.toLocaleString(locale) })}</small>}
            </div>
          );
        })}
      </div>
      <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
      <div className="form-actions">
        <button type="submit" className="btn">{t("Save")}</button>
        <button type="button" className="btn ghost" onClick={onClear}>{t("Clear")}</button>
      </div>
      <p role="status" className="small-note soil-saved">
        {message === "saved" && t("Saved.")}
        {message === "empty" && t("Fill in at least one box first.")}
      </p>
    </form>
  );
}

export default FarmResourcesForm;
