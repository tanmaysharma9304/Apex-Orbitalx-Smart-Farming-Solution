import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import { WeatherIcon } from "../components/widgets/WeatherIcons";
import WidgetStatus from "../components/widgets/WidgetStatus";
import { useForecast } from "../context/ForecastContext";
import { usePreferences } from "../context/PreferencesContext";
import { CROPS, pick } from "../data/crops";
import { STAGE_END_DAYS, STAGE_NAMES, STAGE_TIPS, stageAt } from "../data/growthStages";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { formatDate, formatMm, formatPercent, formatTemp, formatWind } from "../lib/format";
import { todayTasks } from "../lib/todayTasks";
import { describeWeather, weatherKind } from "../lib/weatherRisk";
import PageHeader from "./PageHeader";

const DAY_MS = 864e5;

// Original "What to Do Today": a short checklist. The original's field
// irrigation items used made-up fields and soil moisture, so they are replaced
// by rule-of-thumb checks on the LIVE forecast (ESTIMATE), plus the crop the
// farmer saved on the Crop Growth page (YOUR INPUT).
function TodayPage({ onNavigate }) {
  const { status, data, error, retry } = useForecast();
  const { units } = usePreferences();
  const { t, lang, locale } = useLanguage();
  const [growth] = useFarmerStorage("growth", null);
  const [now] = useState(() => Date.now()); // read the clock once (keeps render pure)
  const today = data?.days?.[0];
  const tasks = data ? todayTasks(data) : [];
  const fmtVars = (v) => ({ ...v, ...(v.mm != null ? { mm: formatMm(v.mm) } : {}) });

  const crop = growth && STAGE_END_DAYS[growth.crop] ? CROPS.find((c) => c.id === growth.crop) : null;
  const daysSince = growth?.date ? Math.floor((now - new Date(`${growth.date}T00:00:00`).getTime()) / DAY_MS) : null;
  const stage = crop && daysSince != null && daysSince >= 0 ? stageAt(crop.id, daysSince) : null;

  return (
    <>
      <PageHeader
        title={t("What to Do Today")}
        subtitle={formatDate(new Date(now), locale, { weekday: "long", day: "numeric", month: "long" })}
      />
      <div className="work">
        <WidgetStatus status={status} error={error} onRetry={retry}>
          {today && (
            <section className="panel today-wx">
              <WeatherIcon kind={weatherKind(today.code, today.rain)} />
              <div className="t">
                <b>{t(describeWeather(today.code))} · {formatTemp(today.tMin, units)} / {formatTemp(today.tMax, units)}</b>
                <span className="muted">
                  {t("Rain")}: {formatMm(today.rain)} ({formatPercent(today.rainChance)}) · {t("Wind")}: {formatWind(today.windMax)}
                  {data.current.humidity != null && <> · {t("Humidity now")}: {formatPercent(data.current.humidity)}</>}
                </span>
              </div>
              <DataBadge kind="live" source={data.source} />
            </section>
          )}
          <div className="g2 g2-auto">
            {tasks.map((task) => (
              <section key={task.id} className={`panel task ${task.tone}`}>
                <div className="ph">
                  <h3 className="s"><Icon name={task.icon} />{t(task.title)}</h3>
                  <DataBadge kind="estimate" />
                </div>
                <p>{t(task.text, fmtVars(task.vars))}</p>
              </section>
            ))}
          </div>
        </WidgetStatus>

        <section className="panel">
          <div className="ph">
            <h3 className="s"><Icon name="sprout" />{t("Your crop")}</h3>
            {stage && <DataBadge kind="input" />}
          </div>
          {stage ? (
            <>
              <p style={{ margin: "0 0 6px" }}>
                <b>{pick(crop.names, lang)}</b> · {t("{days} days after sowing", { days: daysSince })} ·{" "}
                {stage.index < 4 ? pick(STAGE_NAMES[stage.index], lang) : t("Harvest time or later")}
              </p>
              <p style={{ margin: 0 }}>{pick(STAGE_TIPS[Math.min(stage.index, 3)], lang)}</p>
              <p className="muted small-note">{t("Stage from typical crop durations, not observed in your field.")}</p>
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              {t("Add your crop and sowing date to see its growth stage here.")}{" "}
              <button type="button" className="link" onClick={() => onNavigate("growth")}>{t("Open Crop Growth")}</button>
            </p>
          )}
        </section>

        <p className="muted small-note">
          {t("Checks use simple rules on the live forecast for Sindhanur. Field-level advice needs your saved fields (Phase 4).")}
        </p>
      </div>
    </>
  );
}

export default TodayPage;
