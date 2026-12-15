import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, parseISODate } from "../../lib/format";

// Saved entries with a delete button. `lines(entry)` gives the text to show.
function LogList({ entries, empty, lines, onDelete }) {
  const { t, locale } = useLanguage();
  const day = (iso) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "short", year: "numeric" });

  if (entries.length === 0) return <p className="stage-text">{empty}</p>;
  return (
    <ul className="log">
      {entries.map((e) => (
        <li key={e.id} className="card">
          <div>
            <b>{day(e.date)}</b>
            {lines(e).filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
          </div>
          <button type="button" className="btn ghost" aria-label={t("Delete note from {date}", { date: day(e.date) })}
            onClick={() => onDelete(e.id)}>{t("Delete")}</button>
        </li>
      ))}
    </ul>
  );
}

export default LogList;
