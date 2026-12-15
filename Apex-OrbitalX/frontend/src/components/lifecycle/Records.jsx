import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { entriesOf } from "../../lib/log";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";
import LogList from "./LogList";

// A form that adds dated records, and the list of records below it.
//   fields  - [{ id, label, unit?, type: "date"|"number"|"text"|"select", options?, required?, maxLength? }]
//   make    - (crop, raw, now) => { errors: { field: message } } or { entry }
//   log     - every saved record (all crops); setLog saves the new list
//   preview - (raw) => text under the form while the farmer types, or null
//   summary - shown above the list
function Records({ crop, name, title, listTitle, empty, fields, make, log, setLog, lines, preview, summary }) {
  const { t } = useLanguage();
  const [today] = useState(() => toISODate(Date.now()));
  const blank = Object.fromEntries(fields.map((f) => [f.id, f.type === "date" ? today : ""]));
  const [raw, setRaw] = useState(blank);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [listMessage, setListMessage] = useState("");
  const inputId = (id) => `${name}_${id}`;

  const change = (id) => (e) => {
    setRaw({ ...raw, [id]: e.target.value });
    setErrors({ ...errors, [id]: undefined });
    setMessage("");
  };
  const onSubmit = (e) => {
    e.preventDefault();
    const { errors: found, entry } = make(crop, raw, Date.now());
    setListMessage("");
    if (found) {
      setErrors(found);
      setMessage("");
      const first = fields.find((f) => found[f.id]);
      e.currentTarget.elements[inputId(first.id)].focus();
      return;
    }
    setLog([...(Array.isArray(log) ? log : []), entry]);
    setRaw(blank);
    setErrors({});
    setMessage("Saved.");
  };
  const remove = (id) => {
    const rest = log.filter((e) => e.id !== id);
    setLog(rest.length ? rest : null);
    setMessage("");
    setListMessage("Record deleted.");
  };

  const input = (f) => {
    const props = {
      id: inputId(f.id), value: raw[f.id], onChange: change(f.id), required: f.required,
      "aria-invalid": !!errors[f.id], "aria-describedby": errors[f.id] ? `${inputId(f.id)}_error` : undefined,
    };
    if (f.type === "select") {
      return (
        <select {...props}>
          <option value="">{t("Select")}</option>
          {f.options.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
        </select>
      );
    }
    if (f.type === "date") return <input {...props} type="date" max={today} />;
    if (f.type === "number") return <input {...props} type="number" inputMode="decimal" min="0" step="any" />;
    return <input {...props} type="text" maxLength={f.maxLength} autoComplete="off" />;
  };
  const hint = preview?.(raw);

  return (
    <>
      <form className="panel" onSubmit={onSubmit} noValidate>
        <div className="ph">
          <h3 className="s">{title}</h3>
          <DataBadge kind="input" />
        </div>
        <div className="g2 form-grid">
          {fields.map((f) => (
            <div className="field" key={f.id}>
              <label htmlFor={inputId(f.id)}>
                {t(f.label)}{f.unit && <small className="muted"> {t(f.unit)}</small>}{f.required && " *"}
              </label>
              {input(f)}
              {errors[f.id] && <small className="form-error" id={`${inputId(f.id)}_error`}>{t(errors[f.id])}</small>}
            </div>
          ))}
        </div>
        {hint && <p className="stage-text records-hint"><b>{hint}</b></p>}
        <div className="form-actions"><button type="submit" className="btn">{t("Save")}</button></div>
        <p role="status" className="small-note soil-saved">{message && t(message)}</p>
      </form>

      <Panel icon="book" title={listTitle}>
        {summary}
        <LogList entries={entriesOf(log, crop)} empty={empty} lines={lines} onDelete={remove} />
        <p role="status" className="small-note soil-saved">{listMessage && t(listMessage)}</p>
        <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
      </Panel>
    </>
  );
}

export default Records;
