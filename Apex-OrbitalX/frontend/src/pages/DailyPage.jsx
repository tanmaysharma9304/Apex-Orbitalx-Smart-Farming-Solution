import { useState } from "react";
import SowingDate from "../components/farm/SowingDate";
import StageBar from "../components/farm/StageBar";
import TodayList from "../components/farm/TodayList";
import WeatherStrip from "../components/farm/WeatherStrip";
import CropPicker from "../components/lifecycle/CropPicker";
import CropArt from "../components/recommend/CropArt";
import SowDate from "../components/recommend/SowDate";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { HAZARD_NAMES, riskAdvice } from "../components/widgets/riskText";
import { useFarm } from "../context/FarmContext";
import { useForecast } from "../context/ForecastContext";
import { useJourney } from "../context/JourneyContext";
import { SOWING_CALENDAR } from "../data/cropCalendar";
import { CROPS, pick } from "../data/crops";
import { STAGES_OF } from "../data/cropTasks";
import { HANDBOOK } from "../data/handbook";
import { useSowing } from "../hooks/useSowing";
import { useLanguage } from "../i18n/LanguageContext";
import { dailyPlan } from "../lib/advisory";
import { buildAlerts } from "../lib/alerts";
import { startOf } from "../lib/farm";
import { formatDate, monthName, parseISODate, toISODate } from "../lib/format";
import { dateError } from "../lib/sowing";
import { cropTiming } from "../lib/suitability";
import PageHeader from "./PageHeader";

// "What should I do today?" for the farmer's crop.
function DailyPage({ onNavigate }) {
  const { t, locale } = useLanguage();
  const { crop } = useJourney();
  const [now] = useState(() => Date.now());

  return (
    <>
      <PageHeader title={t("What should I do today?")} subtitle={formatDate(new Date(now), locale, { weekday: "long", day: "numeric", month: "long" })} />
      <div className="work">
        {crop ? <CropDay key={crop} crop={crop} now={now} onNavigate={onNavigate} /> : (
          <section className="panel ask-card">
            <Icon name="sprout" />
            <h3>{t("Which crop do you grow?")}</h3>
            <p>{t("Let us compare crops for your farm, or pick the crop you already grow.")}</p>
            <button type="button" className="btn big" onClick={() => onNavigate("recommend")}>{t("Help me choose a crop")}</button>
            <CropPicker />
          </section>
        )}
        <WeatherStrip />
      </div>
    </>
  );
}

function CropDay({ crop, now, onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const { date, saveDate } = useSowing(crop);
  const { data, risks, status } = useForecast();
  const { farm } = useFarm();
  const [editing, setEditing] = useState(false);
  const name = pick(CROPS.find((c) => c.id === crop).names, lang);
  const sown = !dateError(crop, date, now);
  const day = (iso) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "short", year: "numeric" });
  const save = (iso) => {
    saveDate(iso);
    setEditing(false);
  };

  if (!sown) {
    const { months } = SOWING_CALENDAR.find((c) => c.id === crop);
    return (
      <>
        <section className="panel">
          <div className="crop-head"><CropArt crop={crop} /><div><h3>{name}</h3><p className="muted">{t("Not sown yet")}</p></div><CropPicker /></div>
          <SowDate crop={crop} sow={cropTiming(crop, startOf(farm, new Date(now))).sow} />
          <p className="stage-text">{t("Already sown? Add the date to get advice for each day.")}</p>
          <SowingDate crop={crop} date={date} onSave={save} />
        </section>
        <Panel icon="cal" title={t("Before you sow")} badge={<DataBadge kind="guidance" />}>
          <p className="stage-text"><b>{t("Usual sowing months")}:</b> {months.map((m) => monthName(m, locale)).join(", ")}</p>
          <p className="stage-text">{pick(HANDBOOK[crop][1], lang)}</p>
          <PageLinks ids={["prepare-land", "sow"]} onNavigate={onNavigate} />
        </Panel>
      </>
    );
  }

  const plan = dailyPlan(crop, date, now, data);
  const alerts = buildAlerts(risks, data?.days);
  return (
    <>
      <section className="panel">
        <div className="crop-head">
          <CropArt crop={crop} />
          <div>
            <h3>{name}</h3>
            <p className="muted">{t("Day {n} after sowing", { n: plan.days.toLocaleString(locale) })}</p>
          </div>
          <button type="button" className="link" aria-expanded={editing} onClick={() => setEditing(!editing)}>{t("Change crop or date")}</button>
        </div>
        {editing && <div className="crop-edit"><CropPicker /><SowingDate crop={crop} date={date} onSave={save} onCancel={() => setEditing(false)} /></div>}
        <StageBar crop={crop} index={plan.index} />
        <dl className="facts">
          {plan.next && <div><dt>{t("Next stage")}</dt><dd>{t(STAGES_OF[crop][plan.next.index])}, {t("around {date}", { date: day(plan.next.date) })}</dd></div>}
          <div><dt>{t("Expected harvest")}</dt><dd>{t("Around {date}", { date: day(plan.harvest) })}</dd></div>
        </dl>
      </section>

      <Panel icon="check" title={t("Today's work")} small={false} badge={<DataBadge kind="guidance" />}>
        <TodayList crop={crop} day={toISODate(now)} items={plan.today} />
      </Panel>

      <div className="g2 g2-auto">
        <Panel icon="cloud" title={t("Weather care")} badge={<DataBadge kind="estimate" />}>
          {status === "loading" && <p className="muted">{t("Loading live forecast for Sindhanur…")}</p>}
          {status === "error" && <p className="muted">{t("Live weather is unavailable right now.")}</p>}
          <ul className="care-list">
            {plan.weather.map((w) => <li key={w.id} className={w.tone}><b>{t(w.title)}</b> {t(w.text, w.vars)}</li>)}
            {alerts.map((a) => <li key={a.id} className="warn"><b>{t(HAZARD_NAMES[a.id])}</b> {riskAdvice(a.risk, t)}</li>)}
          </ul>
          <button type="button" className="link" onClick={() => onNavigate("alerts")}>{t("See all alerts")} <Icon name="arrow" /></button>
        </Panel>
        <Panel icon="cal" title={t("Coming up")} badge={<DataBadge kind="guidance" />}>
          {plan.upcoming.length === 0 ? <p className="stage-text">{t("No more dated work for this crop.")}</p> : (
            <ul className="next-list">
              {plan.upcoming.map((u) => (
                <li key={u.id}><span>{formatDate(parseISODate(u.date), locale)}</span><div><b>{t(u.title)}</b><p>{t(u.text)}</p></div></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <Panel icon="book" title={t("Keep records")}>
        <PageLinks ids={["monitor", "water-nutrients", "plan-harvest"]} onNavigate={onNavigate} />
      </Panel>
      <p className="muted small-note">
        {t("General guidance from typical crop days and the Sindhanur forecast. Nobody has checked your field. For doubts call the Kisan Call Centre (free): 1800-180-1551.")}
      </p>
    </>
  );
}

export default DailyPage;
