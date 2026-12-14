import { useState } from "react";
import { useForecast } from "../../context/ForecastContext";
import { usePreferences } from "../../context/PreferencesContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { dayLabel, formatMm, formatPercent, formatTemp, formatTime, formatWind } from "../../lib/format";
import { dayRisk, describeWeather, weatherKind } from "../../lib/weatherRisk";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import { HazardIcon, WeatherIcon } from "./WeatherIcons";
import { HAZARD_NAMES } from "./riskText";
import WidgetStatus from "./WidgetStatus";

const RANGES = [3, 5, 7, 16];
const HAZARDS = ["dry", "flood", "heat", "storm"];

// Original wWx(): day buttons, hazard tabs and a detail box - now fed by the
// real Open-Meteo forecast for Sindhanur.
function WeatherForecastPanel() {
  const { status, data, risks, error, retry } = useForecast();
  const { units } = usePreferences();
  const { t, locale } = useLanguage();
  const [range, setRange] = useState(7);
  const [selected, setSelected] = useState(0);
  const [hazard, setHazard] = useState("dry");

  const days = data ? data.days.slice(0, range) : [];
  const sel = Math.min(selected, Math.max(0, days.length - 1));
  const day = days[sel];
  const level = dayRisk(hazard, day, risks);

  return (
    <section className="panel">
      <div className="ph">
        <h3 className="s">
          <Icon name="cloud" style={{ color: "#3b82f6", fill: "#3b82f6", stroke: "none" }} />
          {t("Weather & Hazard Forecast")}
        </h3>
        <select className="sel" aria-label={t("Forecast range")} value={range} onChange={(e) => setRange(Number(e.target.value))}>
          {RANGES.map((n) => (
            <option key={n} value={n}>{t("Next {n} Days", { n })}</option>
          ))}
        </select>
      </div>

      <WidgetStatus status={status} error={error} onRetry={retry}>
        <div className={`days${range > 7 ? " many" : ""}`} style={{ "--n": Math.min(range, 7) }}>
          {days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              className="day"
              aria-pressed={sel === i}
              aria-label={`${dayLabel(d.date, i, locale)} ${t(describeWeather(d.code))}`}
              onClick={() => setSelected(i)}
            >
              {i === 0 ? t("Today") : dayLabel(d.date, i, locale)}
              <WeatherIcon kind={weatherKind(d.code, d.rain)} />
              <b>{formatTemp(d.tMax, units)}</b>
            </button>
          ))}
        </div>

        <p className="muted src-line">
          <DataBadge kind="live" source={data?.source} />{" "}
          {t("Updated {time}", { time: data ? formatTime(data.fetchedAt, locale) : "–" })}
          {data?.stale && <span className="stale-note">{t("Older saved copy: the live update failed.")}</span>}
        </p>

        <div className="haz">
          {HAZARDS.map((h) => (
            <button key={h} type="button" aria-pressed={hazard === h} onClick={() => setHazard(h)}>
              <HazardIcon type={h} />
              {t(HAZARD_NAMES[h])}
            </button>
          ))}
        </div>

        {day && (
          <div className="detail">
            <span><b>{sel === 0 ? t("Today") : dayLabel(day.date, sel, locale)}</b>: {t(describeWeather(day.code))}</span>
            <span>{t("Rain chance")}: <b>{formatPercent(day.rainChance)}</b></span>
            <span>{t("Rain")}: <b>{formatMm(day.rain)}</b></span>
            <span>{t("Wind")}: <b>{formatWind(day.windMax)}</b></span>
            <span>{t("Min / Max")}: <b>{formatTemp(day.tMin, units)} / {formatTemp(day.tMax, units)}</b></span>
            {sel === 0 && data.current.humidity != null && (
              <span>{t("Humidity now")}: <b>{formatPercent(data.current.humidity)}</b></span>
            )}
            <span style={{ gridColumn: "1/-1" }}>
              {t(HAZARD_NAMES[hazard])}: <b>{t(level)}</b> · {t("estimated from the forecast, not an official warning")}
            </span>
          </div>
        )}
      </WidgetStatus>
    </section>
  );
}

export default WeatherForecastPanel;
