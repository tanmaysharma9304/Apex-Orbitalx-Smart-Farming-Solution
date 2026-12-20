import { useState } from "react";
import farmerPhoto from "../assets/hero/farmer-tablet.webp";
import AlertCard from "../components/farm/AlertCard";
import FieldBar from "../components/farm/FieldBar";
import SowingDate from "../components/farm/SowingDate";
import StageBar from "../components/farm/StageBar";
import TodayList from "../components/farm/TodayList";
import WeatherStrip from "../components/farm/WeatherStrip";
import CropArt from "../components/recommend/CropArt";
import Icon from "../components/ui/Icon";
import Panel from "../components/ui/Panel";
import { NAV_GROUPS } from "../config/navigation";
import { useAuth } from "../context/AuthContext";
import { useFarm } from "../context/FarmContext";
import { useForecast } from "../context/ForecastContext";
import { useJourney } from "../context/JourneyContext";
import { CROPS, pick } from "../data/crops";
import { useSowing } from "../hooks/useSowing";
import { useLanguage } from "../i18n/LanguageContext";
import { dailyPlan } from "../lib/advisory";
import { buildAlerts } from "../lib/alerts";
import { toISODate } from "../lib/format";
import { dateError } from "../lib/sowing";

const START = [
  ["pin", "Tell us about your farm", "Location, resources, land and time."],
  ["sprout", "Compare crops", "See which crops fit and why."],
  ["check", "Follow daily advice", "Know what to do today."],
];

// The farmer's start page: one next action, today's work, weather and alerts.
function FarmerHome({ onNavigate }) {
  const { t } = useLanguage();
  const { farmer } = useAuth();
  const { farm } = useFarm();
  const { crop } = useJourney();
  const { data, risks } = useForecast();
  const alerts = buildAlerts(risks, data?.days);

  return (
    <div className="fhome">
      <header className="fhero">
        <img src={farmerPhoto} alt="" />
        <div>
          <p>{t("Namaskara, {name}", { name: farmer.full_name })}</p>
          <h1>{crop ? t("What should I do today?") : t("Grow the right crop, one day at a time")}</h1>
          {!crop && (
            <button type="button" className="btn big" onClick={() => onNavigate(farm ? "recommend" : "farm")}>
              {farm ? t("See crops for my farm") : t("Set up my farm")} <Icon name="arrow" />
            </button>
          )}
        </div>
      </header>
      <div className="work">
        <FieldBar onNavigate={onNavigate} />
        {crop ? <CropToday key={crop} crop={crop} onNavigate={onNavigate} /> : (
          <ol className="start-steps">
            {START.map(([icon, title, text], i) => (
              <li key={title} className={farm && i === 0 ? "done" : ""}>
                <Icon name={farm && i === 0 ? "check" : icon} /><b>{i + 1}. {t(title)}</b><span>{t(text)}</span>
              </li>
            ))}
          </ol>
        )}
        <WeatherStrip />
        {alerts.length > 0 && (
          <Panel icon="bell" title={t("Most important alert")}
            action={<button type="button" className="link" onClick={() => onNavigate("alerts")}>{t("See all alerts")} <Icon name="arrow" /></button>}>
            <AlertCard alert={alerts[0]} updated={data?.fetchedAt} />
            <p className="muted small-note">{t("Estimated from the forecast. Not an official warning.")}</p>
          </Panel>
        )}
        <h2 className="block-title">{t("Farm services")}</h2>
        <div className="service-row">
          {NAV_GROUPS.services.map((p) => (
            <button key={p.id} type="button" onClick={() => onNavigate(p.id)}><Icon name={p.icon} /><b>{t(p.label)}</b></button>
          ))}
        </div>
      </div>
    </div>
  );
}

// The crop, its stage and the first three jobs of today.
function CropToday({ crop, onNavigate }) {
  const { t, lang } = useLanguage();
  const [now] = useState(() => Date.now());
  const { date, saveDate } = useSowing(crop);
  const { data } = useForecast();
  const name = pick(CROPS.find((c) => c.id === crop).names, lang);
  const plan = dateError(crop, date, now) ? null : dailyPlan(crop, date, now, data);

  return (
    <section className="panel">
      <div className="crop-head">
        <CropArt crop={crop} />
        <div><h3>{name}</h3><p className="muted">{plan ? t("Day {n} after sowing", { n: plan.days }) : t("Not sown yet")}</p></div>
      </div>
      {plan ? (
        <>
          <StageBar crop={crop} index={plan.index} />
          <TodayList crop={crop} day={toISODate(now)} items={plan.today.slice(0, 3)} />
        </>
      ) : <SowingDate crop={crop} date={date} onSave={saveDate} />}
      <button type="button" className="btn big" onClick={() => onNavigate("daily")}>{t("Open daily advice")} <Icon name="arrow" /></button>
    </section>
  );
}

export default FarmerHome;
