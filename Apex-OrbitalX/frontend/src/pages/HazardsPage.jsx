import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import Panel from "../components/ui/Panel";
import WatchDays from "../components/widgets/WatchDays";
import { HazardIcon } from "../components/widgets/WeatherIcons";
import WidgetStatus from "../components/widgets/WidgetStatus";
import { HAZARD_NAMES, riskAdvice, riskSummary } from "../components/widgets/riskText";
import { useForecast } from "../context/ForecastContext";
import { usePreferences } from "../context/PreferencesContext";
import { useLanguage } from "../i18n/LanguageContext";
import { formatTime } from "../lib/format";
import { sortByLevel } from "../lib/weatherRisk";
import PageHeader from "./PageHeader";

const FILTERS = ["All", "High", "Medium", "Low"];
const OFFICIAL_SOURCES = [
  { name: "IMD (India Meteorological Department)", href: "https://mausam.imd.gov.in/", what: "Official weather warnings for India" },
  { name: "KSNDMC (Karnataka)", href: "https://www.ksndmc.org/", what: "Karnataka drought, rain and disaster monitoring" },
  { name: "SACHET (NDMA)", href: "https://sachet.ndma.gov.in/", what: "Official disaster alerts for your area" },
  { name: "Central Water Commission", href: "https://ffs.india-water.gov.in/", what: "Official flood forecast for rivers" },
];

// Original Hazard Alerts page (severity tabs + alert cards). Instead of the
// original's invented alerts, it shows the four risks ESTIMATED from the live
// forecast, with the official warning sources next to them.
function HazardsPage() {
  const { status, data, risks, error, retry } = useForecast();
  const { units } = usePreferences();
  const { t, locale } = useLanguage();
  const [filter, setFilter] = useState("All");
  const list = sortByLevel(risks).filter((r) => filter === "All" || r.level === filter);

  return (
    <>
      <PageHeader title={t("Hazard Alerts")} subtitle={t("Weather risks estimated from the 16-day forecast for Sindhanur")} />
      <div className="work">
        <section className="panel notice-panel">
          <DataBadge kind="estimate" />
          <p>
            {t("These are estimates from the forecast using simple rules, not official warnings. Always follow IMD and KSNDMC warnings.")}
            {data && <> {t("Forecast updated {time}.", { time: formatTime(data.fetchedAt, locale) })}</>}
          </p>
        </section>

        <div className="tabs" role="group" aria-label={t("Filter by level")}>
          {FILTERS.map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(f)}</button>
          ))}
        </div>

        <WidgetStatus status={status} error={error} onRetry={retry}>
          <div className="g2 g2-auto">
            {list.length === 0 && (
              <section className="panel"><p className="muted" style={{ margin: 0 }}>{t("No risks at this level in the next 16 days.")}</p></section>
            )}
            {list.map((r) => (
              <div key={r.id} className={`alert ${r.level}`}>
                <div className="hz-box"><div><HazardIcon type={r.id} /></div></div>
                <div className="body">
                  <h4>
                    <span>{t(HAZARD_NAMES[r.id])}</span>
                    <span className={`badge ${r.level}`}>{t(r.level)}</span>
                  </h4>
                  <p className="alert-line"><Icon name="clock" /><span>{riskSummary(r, t, units)}</span></p>
                  <p className="alert-advice">{riskAdvice(r, t)}</p>
                </div>
              </div>
            ))}
          </div>
        </WidgetStatus>

        {data && <WatchDays days={data.days} />}

        <Panel icon="info" title={t("Official warnings")} badge={<DataBadge kind="guidance" />}>
          <div className="card">
            {OFFICIAL_SOURCES.map((s) => (
              <div className="row" key={s.href}>
                <Icon name="alert" />
                <div className="t">
                  <b><a href={s.href} target="_blank" rel="noopener noreferrer">{s.name}</a></b>
                  <span>{t(s.what)}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="muted small-note">{t("River and dam levels are not connected to this app. Check the official websites for floods from the Tungabhadra.")}</p>
          <p className="muted small-note">{t("How the estimate works: dry spell = total rain in 16 days; flood = highest 3-day rain; heat = hottest day; thunderstorm = storm days in the next 7 days.")}</p>
        </Panel>
      </div>
    </>
  );
}

export default HazardsPage;
