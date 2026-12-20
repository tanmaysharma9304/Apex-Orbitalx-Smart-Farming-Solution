import { useState } from "react";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import DataBadge from "../ui/DataBadge";

// The list of fields. They are added and deleted on My Farm. Only fields from
// the old form are deleted here: that asks first, because the notes go too.
function FieldForm({ fields, noteCount, onDelete, onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const [asking, setAsking] = useState(null); // id of the field to confirm
  const [message, setMessage] = useState("");
  const confirmDelete = (id) => {
    onDelete(id);
    setAsking(null);
    setMessage("Record deleted.");
  };

  return (
    <section className="panel">
      <div className="ph">
        <h3 className="s">{t("My fields and land")}</h3>
        <DataBadge kind="input" />
      </div>
      <ul className="log field-list">
        {fields.map((f) => (
          <li key={f.id} className="card">
            <div>
              <b>{f.name}</b>
              <p>
                {[
                  f.crop && pick(CROPS.find((c) => c.id === f.crop).names, lang),
                  f.area && `${f.area.toLocaleString(locale)} ${t(f.areaUnit)}`,
                  !f.place && t("No location saved"),
                ].filter(Boolean).join(" · ")}
              </p>
              {asking === f.id && <p><b>{t("Delete this field and its {n} ground notes?", { n: noteCount(f.id) })}</b></p>}
            </div>
            {f.old && (asking === f.id ? (
              <div className="confirm">
                <button type="button" className="btn" onClick={() => confirmDelete(f.id)}>{t("Yes, delete")}</button>
                <button type="button" className="btn ghost" onClick={() => setAsking(null)}>{t("Keep it")}</button>
              </div>
            ) : (
              <button type="button" className="btn ghost" aria-label={t("Delete {name}", { name: f.name })}
                onClick={() => setAsking(f.id)}>{t("Delete")}</button>
            ))}
          </li>
        ))}
      </ul>
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={() => onNavigate("farm")}>{t("Add or change fields in My Farm")}</button>
      </div>
      <p role="status" className="small-note soil-saved">{message && t(message)}</p>
    </section>
  );
}

export default FieldForm;
