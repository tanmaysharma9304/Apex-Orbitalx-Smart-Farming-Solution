import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { toISODate } from "../../lib/format";
import { entriesOf } from "../../lib/log";
import PlaceInput from "../fields/PlaceInput";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";
import LogList from "./LogList";

// A form that adds dated records, and the list of records below it.
//   fields  - [{ id, label, unit?, type: "date"|"number"|"text"|"select"|"place"|"photo",
//             options?, required?, maxLength? }]
//   make    - (crop, raw, now) => { errors: { field: message } } or { entry }
//   log     - every saved record (all crops); setLog saves the new list
//   preview - (raw) => text under the form while the farmer types, or null
//   summary - shown above the list
//   onEntry, onRemove - optional async work beside saving and deleting (photos).
//             onEntry returns { field: message } when it failed.
function Records({ crop, name, title, listTitle, empty, fields, make, log, setLog, lines, preview, summary, onEntry, onRemove }) {
  const { t } = useLanguage();
  const [today] = useState(() => toISODate(Date.now()));
  const blank = Object.fromEntries(fields.map((f) => [f.id, f.type === "date" ? today : ""]));
  const [raw, setRaw] = useState(blank);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [listMessage, setListMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0); // a new key empties the file box
  const inputId = (id) => `${name}_${id}`;

  const put = (id, value) => {
    setRaw({ ...raw, [id]: value });
    setErrors({ ...errors, [id]: undefined });
    setMessage("");
  };
  const change = (id) => (e) => put(id, e.target.value);
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { errors: found, entry } = make(crop, raw, Date.now());
    setListMessage("");
    if (found) {
      setErrors(found);
      setMessage("");
      const first = fields.find((f) => found[f.id]);
      form.elements[inputId(first.id)].focus();
      return;
    }
    if (onEntry) {
      setBusy(true);
      const failed = await onEntry(entry, raw);
      setBusy(false);
      if (failed) {
        setErrors(failed);
        return;
      }
    }
    setLog([...(Array.isArray(log) ? log : []), entry]);
    setRaw(blank);
    setErrors({});
    setRound(round + 1);
    setMessage("Saved.");
  };
  const remove = (id) => {
    const rest = log.filter((e) => e.id !== id);
    setLog(rest.length ? rest : null);
    setMessage("");
    setListMessage("Record deleted.");
    onRemove?.(id);
  };

  const input = (f) => {
    const props = {
      id: inputId(f.id), value: raw[f.id], onChange: change(f.id), required: f.required,
      "aria-invalid": !!errors[f.id], "aria-describedby": errors[f.id] ? `${inputId(f.id)}_error` : undefined,
    };
    if (f.type === "place") {
      return <PlaceInput id={props.id} value={raw[f.id]} onChange={(v) => put(f.id, v)} describedBy={props["aria-describedby"]} />;
    }
    if (f.type === "photo") {
      return <input key={round} {...props} value={undefined} type="file" accept="image/*" onChange={(e) => put(f.id, e.target.files[0] ?? "")} />;
    }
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
        <div className="form-actions"><button type="submit" className="btn" disabled={busy}>{t("Save")}</button></div>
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
