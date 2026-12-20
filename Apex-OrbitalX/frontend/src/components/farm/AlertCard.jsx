import { usePreferences } from "../../context/PreferencesContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, formatTime, parseISODate } from "../../lib/format";
import { HazardIcon } from "../widgets/WeatherIcons";
import { HAZARD_NAMES, riskAdvice, riskSummary } from "../widgets/riskText";

const SEVERITY = { High: "High risk", Medium: "Medium risk" };

// One alert: type, severity, place, time and what to do.
function AlertCard({ alert, updated }) {
  const { t, locale } = useLanguage();
  const { units } = usePreferences();
  const { risk, level, from } = alert;
  return (
    <article className={`alert ${level}`}>
      <div className="hz-box"><div><HazardIcon type={alert.id} /></div></div>
      <div className="body">
        <h4><span>{t(HAZARD_NAMES[alert.id])}</span><span className={`badge ${level}`}>{t(SEVERITY[level])}</span></h4>
        <p>{riskSummary(risk, t, units)}</p>
        <p className="alert-do"><b>{t("What to do:")}</b> {riskAdvice(risk, t)}</p>
        <p className="alert-meta">
          {t("Sindhanur area")}
          {from && <> · {t("From {date}", { date: formatDate(parseISODate(from), locale, { weekday: "short", day: "numeric", month: "short" }) })}</>}
          {updated && <> · {t("Forecast updated {time}.", { time: formatTime(updated, locale) })}</>}
        </p>
      </div>
    </article>
  );
}

export default AlertCard;
