import { useForecast } from "../../context/ForecastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatMm, formatPercent, formatTemp, formatWind } from "../../lib/format";
import { describeWeather, weatherKind } from "../../lib/weatherRisk";
import DataBadge from "../ui/DataBadge";
import { WeatherIcon } from "../widgets/WeatherIcons";
import WidgetStatus from "../widgets/WidgetStatus";

// Today's forecast for Sindhanur in one line.
function WeatherStrip() {
  const { t } = useLanguage();
  const { units } = usePreferences();
  const { status, data, error, retry } = useForecast();
  const today = data?.days?.[0];
  return (
    <section className="panel" aria-label={t("Today's weather")}>
      <WidgetStatus status={status} error={error} onRetry={retry}>
        {today && (
          <div className="today-wx">
            <WeatherIcon kind={weatherKind(today.code, today.rain)} />
            <div className="t">
              <b>{t(describeWeather(today.code))} · {formatTemp(today.tMin, units)} / {formatTemp(today.tMax, units)}</b>
              <span className="muted">{t("Rain")}: {formatMm(today.rain)} ({formatPercent(today.rainChance)}) · {t("Wind")}: {formatWind(today.windMax)}</span>
            </div>
            <DataBadge kind="live" source={data.source} />
          </div>
        )}
      </WidgetStatus>
    </section>
  );
}

export default WeatherStrip;
