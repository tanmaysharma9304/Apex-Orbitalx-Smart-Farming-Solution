import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";
import WidgetStatus from "../widgets/WidgetStatus";
import { useForecast } from "../../context/ForecastContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { dayLabel, formatMm, formatPercent } from "../../lib/format";

const DAYS = 5;

// Rain from the live forecast. Numbers only, with no "sow" or "wait" advice.
function RainAhead() {
  const { t, locale } = useLanguage();
  const { status, data, error, retry } = useForecast();

  return (
    <Panel
      icon="cloud"
      title={t("Rain in the next {n} days", { n: DAYS })}
      badge={status === "ready" && <DataBadge kind="live" source="Open-Meteo" />}
    >
      <WidgetStatus status={status} error={error} onRetry={retry}>
        <dl className="facts">
          {data?.days.slice(0, DAYS).map((d, i) => (
            <div key={d.date}>
              <dt>{i === 0 ? t("Today") : dayLabel(d.date, i, locale)}</dt>
              <dd>
                {formatMm(d.rain)}{" "}
                <small className="muted">{t("({p} chance)", { p: formatPercent(d.rainChance) })}</small>
              </dd>
            </div>
          ))}
        </dl>
        <p className="muted small-note">{t("Forecast for Sindhanur, not for your field. It can change.")}</p>
      </WidgetStatus>
    </Panel>
  );
}

export default RainAhead;
