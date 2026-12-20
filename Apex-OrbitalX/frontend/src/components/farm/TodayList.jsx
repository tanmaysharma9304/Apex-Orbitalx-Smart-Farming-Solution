import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatMm } from "../../lib/format";
import Icon from "../ui/Icon";

// Today's work with tick boxes. The ticks start again every day and for every crop.
function TodayList({ crop, day, items }) {
  const { t } = useLanguage();
  const [saved, setSaved] = useFarmerStorage("doneToday", null);
  const done = saved?.day === day && saved.crop === crop ? saved.ids : [];
  const toggle = (id) => setSaved({ day, crop, ids: done.includes(id) ? done.filter((x) => x !== id) : [...done, id] });

  return (
    <ul className="today-list">
      {items.map((item) => (
        <li key={item.id} className={`${item.tone}${done.includes(item.id) ? " done" : ""}`}>
          <label>
            <span className="today-icon"><Icon name={item.icon} /></span>
            <span className="today-text">
              <b>{t(item.title)}</b>
              <span>{t(item.text, item.vars?.mm != null ? { ...item.vars, mm: formatMm(item.vars.mm) } : item.vars)}</span>
            </span>
            <input type="checkbox" checked={done.includes(item.id)} onChange={() => toggle(item.id)} aria-label={t("Done: {task}", { task: t(item.title) })} />
          </label>
        </li>
      ))}
    </ul>
  );
}

export default TodayList;
