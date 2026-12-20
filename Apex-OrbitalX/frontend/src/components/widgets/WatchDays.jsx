import { usePreferences } from "../../context/PreferencesContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, formatMm, formatTemp, parseISODate } from "../../lib/format";
import { watchDays } from "../../lib/weatherRisk";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";
import { HAZARD_NAMES } from "./riskText";

// The forecast days with heavy rain, heat or storms, so the farmer can plan.
function WatchDays({ days }) {
  const { t, locale } = useLanguage();
  const { units } = usePreferences();
  const list = watchDays(days);

  return (
    <Panel icon="cal" title={t("Days to watch")} badge={<DataBadge kind="estimate" />}>
      {list.length === 0 ? <p className="stage-text">{t("No single day in the forecast reaches a warning level.")}</p> : (
        <ul className="log">
          {list.map(({ day, hazards }) => (
            <li key={day.date} className="card">
              <div>
                <b>{formatDate(parseISODate(day.date), locale, { weekday: "short", day: "numeric", month: "short" })}</b>
                <p>{t("Rain")}: {formatMm(day.rain)} · {t("Max temperature")}: {formatTemp(day.tMax, units)}</p>
              </div>
              <div className="watch-tags">
                {hazards.map((h) => <span key={h.id} className={`badge ${h.level}`}>{t(HAZARD_NAMES[h.id])}: {t(h.level)}</span>)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default WatchDays;
