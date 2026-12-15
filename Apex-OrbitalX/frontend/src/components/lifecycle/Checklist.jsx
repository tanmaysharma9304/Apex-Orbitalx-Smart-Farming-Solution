import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";

// A list of jobs the farmer can tick off: items = [{ id, text }].
// Ticks are saved per crop under storageKey: { Paddy: ["walk", ...] }.
function Checklist({ title, note, storageKey, crop, items }) {
  const { t } = useLanguage();
  const [saved, setSaved] = useFarmerStorage(storageKey, null);
  const done = saved?.[crop] || [];
  const count = items.filter((i) => done.includes(i.id)).length;
  const save = (ids) => setSaved({ ...saved, [crop]: ids });

  return (
    <Panel icon="check" title={title} badge={<DataBadge kind="guidance" />}>
      <p className="stage-text" role="status"><b>{t("{done} of {total} done", { done: count, total: items.length })}</b></p>
      <ul className="checklist">
        {items.map(({ id, text }) => (
          <li key={id}>
            <label>
              <input type="checkbox" checked={done.includes(id)}
                onChange={() => save(done.includes(id) ? done.filter((d) => d !== id) : [...done, id])} />
              <span>{t(text)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="muted small-note">{note} {t("Saved only in this browser on this device.")}</p>
      {count > 0 && (
        <button type="button" className="btn ghost stage-action" onClick={() => save([])}>{t("Clear all ticks")}</button>
      )}
    </Panel>
  );
}

export default Checklist;
