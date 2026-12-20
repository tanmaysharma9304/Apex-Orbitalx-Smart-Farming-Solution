import { useEffect, useState } from "react";
import { ApiError } from "../api";
import FarmFacts from "../components/farm/FarmFacts";
import NeedsFarm from "../components/farm/NeedsFarm";
import CompareTable from "../components/recommend/CompareTable";
import CropResult from "../components/recommend/CropResult";
import { NeedsSources } from "../components/recommend/Needs";
import PlanList from "../components/recommend/PlanList";
import Icon from "../components/ui/Icon";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { useFarm } from "../context/FarmContext";
import { useJourney } from "../context/JourneyContext";
import { useSoilPh } from "../hooks/useSoilPh";
import { useLanguage } from "../i18n/LanguageContext";
import { startOf } from "../lib/farm";
import { FIXES, cropTiming, suggestPlans } from "../lib/suitability";
import { fetchRecommendations } from "../services/recommendations";
import PageHeader from "./PageHeader";

function RecommendPage({ onNavigate }) {
  const { t } = useLanguage();
  const { farm, saveFarm } = useFarm();
  return (
    <>
      <PageHeader title={t("Crop Recommendation")} subtitle={t("Crops compared with your farm")} />
      <div className="work">{farm ? <Results farm={farm} saveFarm={saveFarm} onNavigate={onNavigate} /> : <NeedsFarm onNavigate={onNavigate} />}</div>
    </>
  );
}

function Results({ farm, saveFarm, onNavigate }) {
  const { t } = useLanguage();
  const { token, expireSession } = useAuth();
  const { crop: mine, setCrop } = useJourney();
  const ph = useSoilPh();
  const [now] = useState(() => new Date());
  const start = startOf(farm, now);
  const { month } = start;
  const [state, setState] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const request = JSON.stringify(farm); // the same answers must not ask again

  useEffect(() => {
    const controller = new AbortController();
    fetchRecommendations(JSON.parse(request), { token, signal: controller.signal, month, ph })
      .then((data) => !controller.signal.aborted && setState({ status: "ready", ...data }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) expireSession();
        else setState({ status: "error" });
      });
    return () => controller.abort();
  }, [request, ph, month, token, expireSession, attempt]);

  if (state.status === "loading") return <p className="muted" role="status">{t("Loading…")}</p>;
  if (state.status === "error") {
    return (
      <section className="panel widget-err" role="alert">
        <p>{t("Crop recommendations are not available right now.")}</p>
        <button type="button" className="btn ghost" onClick={() => { setState({ status: "loading" }); setAttempt(attempt + 1); }}>{t("Retry")}</button>
      </section>
    );
  }
  const { source, results } = state;
  const fits = results.filter((r) => r.level !== "LOW");
  const rest = results.filter((r) => r.level === "LOW");
  const blocked = [...new Set(rest.flatMap((r) => r.checks.filter((c) => c.state === "bad").map((c) => c.id)))];
  const plans = suggestPlans(farm, startOf(null, now), { ph });
  const planList = <PlanList plans={plans} chosen={{ start, months: farm.months }} onPick={(plan) => saveFarm({ ...farm, ...plan })} />;
  const choose = (crop) => {
    setCrop(crop);
    onNavigate("daily");
  };
  const list = (items) => (
    <ul className="crop-cards">
      {items.map((r) => <CropResult key={r.crop} result={r} acres={farm.acres} first={r === fits[0] && fits.length > 1} mine={mine === r.crop}
        timing={cropTiming(r.crop, start)} better={r.level === "LOW" ? plans.find((p) => p.crop === r.crop) : null} onChoose={() => choose(r.crop)} />)}
    </ul>
  );

  return (
    <>
      {source === "demo" && (
        <section className="demo-note">
          <b><Icon name="info" />{t("DEMONSTRATION")}</b>
          <p>{t("These levels come from simple trial rules, not from an expert or a tested model. Ask your Raitha Samparka Kendra before you sow.")}</p>
        </section>
      )}

      {fits.length > 0 ? list(fits) : (
        <section className="panel ask-card">
          <Icon name="alert" />
          <h3>{t("No crop fits your answers right now")}</h3>
          <p>{t("We will not suggest a crop that does not fit. These changes could help:")}</p>
          {plans.length > 0 && planList}
          <ul className="fix-list">{blocked.map((id) => FIXES[id] && <li key={id}>{t(FIXES[id])}</li>)}</ul>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => onNavigate("farm")}>{t("Change my answers")}</button>
            <button type="button" className="btn ghost" onClick={() => onNavigate("crops")}>{t("See crops that need less water")}</button>
          </div>
        </section>
      )}

      {fits.length > 0 && plans.length > 0 && <Panel icon="cal" title={t("Good times for your farm")}>{planList}</Panel>}

      <Panel icon="chart" title={t("Compare the crops")}><CompareTable results={results} acres={farm.acres} /><NeedsSources crops={results.map((r) => r.crop)} /></Panel>

      {rest.length > 0 && <><h3 className="block-title">{t("Does not fit now")}</h3>{list(rest)}</>}

      <Panel icon="info" title={t("What we did not check")}>
        <p className="stage-text">
          {t("Slope, height and drainage of your field, groundwater, crop history and today's prices. The app has no checked data for these yet. We compare only paddy, wheat and sugarcane.")}
        </p>
        <PageLinks ids={["soil", "types"]} onNavigate={onNavigate} />
      </Panel>
      <Panel icon="pin" title={t("Your answers")}
        action={<button type="button" className="btn ghost" onClick={() => onNavigate("farm")}>{t("Change")}</button>}>
        <FarmFacts farm={farm} />
      </Panel>
    </>
  );
}

export default RecommendPage;
