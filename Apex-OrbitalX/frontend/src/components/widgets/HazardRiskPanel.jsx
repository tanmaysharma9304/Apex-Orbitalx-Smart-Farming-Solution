import { useForecast } from "../../context/ForecastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { sortByLevel } from "../../lib/weatherRisk";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import Panel from "../ui/Panel";
import { HazardIcon } from "./WeatherIcons";
import { HAZARD_NAMES, riskAdvice, riskSummary } from "./riskText";
import WidgetStatus from "./WidgetStatus";

// Replaces the original's invented alerts with risk ESTIMATED from the real
// forecast, clearly marked as not official, with links to official sources.
const OFFICIAL_LINKS = [
  { label: "IMD", href: "https://mausam.imd.gov.in/" },
  { label: "KSNDMC", href: "https://www.ksndmc.org/" },
];

function HazardRiskPanel({ onNavigate }) {
  const { status, risks, error, retry } = useForecast();
  const { units } = usePreferences();
  const { t } = useLanguage();
  const sorted = sortByLevel(risks);
  const top = sorted[0];
  const raised = sorted.filter((r) => r.level !== "Low");

  return (
    <Panel
      icon="alert"
      small={false}
      title={t("Hazard Alerts")}
      badge={<DataBadge kind="estimate" title={t("Estimated from the forecast. Not an official warning.")} />}
      action={
        <button type="button" className="link" onClick={() => onNavigate("hazards")}>
          {t("View All")} <Icon name="arrow" />
        </button>
      }
    >
      <WidgetStatus status={status} error={error} onRetry={retry}>
        {top && (
          <div className={`alert ${top.level}`}>
            <div style={{ width: 56, height: 56, flex: "none", borderRadius: 10, background: "var(--card)", display: "grid", placeItems: "center" }}>
              <div style={{ width: 34 }}><HazardIcon type={top.id} /></div>
            </div>
            <div className="body">
              <h4>
                <span>{t(HAZARD_NAMES[top.id])}</span>
                <span className={`badge ${top.level}`}>{t(top.level)}</span>
              </h4>
              <p className="alert-line"><Icon name="clock" /><span>{riskSummary(top, t, units)}</span></p>
              <p className="alert-advice">{riskAdvice(top, t)}</p>
            </div>
          </div>
        )}
        <p className="muted small-note">
          {raised.length > 1
            ? t("+{n} more risks above Low in the next 16 days.", { n: raised.length - 1 })
            : raised.length === 0
              ? t("All estimated risks are Low for the next 16 days.")
              : ""}
          {" "}
          {t("Estimated from the forecast. Not an official warning.")}
        </p>
      </WidgetStatus>
      {/* Official sources stay visible even when the live forecast fails. */}
      <p className="muted small-note">
        {t("Official warnings:")}{" "}
        {OFFICIAL_LINKS.map((l, i) => (
          <span key={l.label}>
            {i > 0 && " · "}
            <a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
          </span>
        ))}
      </p>
    </Panel>
  );
}

export default HazardRiskPanel;
