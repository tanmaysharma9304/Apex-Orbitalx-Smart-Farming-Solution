import { useState } from "react";
import CropTabs from "../components/recommend/CropTabs";
import { NeedsList, NeedsSources } from "../components/recommend/Needs";
import DataBadge from "../components/ui/DataBadge";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { useFarm } from "../context/FarmContext";
import { useJourney } from "../context/JourneyContext";
import { SOWING_CALENDAR } from "../data/cropCalendar";
import { VARIETIES } from "../data/cropGuide";
import { CROPS, pick } from "../data/crops";
import { FOOD_BY_STAGE, LOOK_BY_STAGE, STAGES_OF } from "../data/cropTasks";
import { STAGE_END_DAYS } from "../data/growthStages";
import { HANDBOOK, HANDBOOK_SECTIONS } from "../data/handbook";
import { useLanguage } from "../i18n/LanguageContext";
import { monthName } from "../lib/format";
import { monthsOf, monthsText } from "../lib/suitability";
import PageHeader from "./PageHeader";

// Season, varieties, needs and stages of each crop.
function CropTypesPage({ onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const { crop: mine } = useJourney();
  const acres = useFarm().farm?.acres ?? 1;
  const [crop, setCrop] = useState(mine || "Paddy");
  const info = CROPS.find((c) => c.id === crop);
  const variety = VARIETIES[crop];
  const facts = [
    ["Season", info.seasons.map((s) => t(s)).join(", ")],
    ["Usual sowing months", SOWING_CALENDAR.find((c) => c.id === crop).months.map((m) => monthName(m, locale)).join(", ")],
    ["Crop time", monthsText(monthsOf(crop), t)],
    ["Water need", t(info.water)],
  ];

  return (
    <>
      <PageHeader title={t("Crop Types")} subtitle={t("What each crop needs")} />
      <div className="work">
        <CropTabs crop={crop} onChange={setCrop} />
        <div className="g2 g2-auto">
          <Panel icon="leaf" title={pick(info.names, lang)} badge={<DataBadge kind="guidance" />}>
            <dl className="facts">{facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
          </Panel>
          <Panel icon="sprout" title={t("Varieties")}>
            <p className="stage-text"><b>{variety.names}</b></p>
            <p className="stage-text">
              {t(variety.text)}{" "}
              {variety.href && <a href={variety.href} target="_blank" rel="noopener noreferrer">{t("Source: {source}", { source: variety.source })}</a>}
            </p>
            <p className="muted small-note">{t("This is not a recommendation. Ask your Raitha Samparka Kendra which variety suits your field this season.")}</p>
          </Panel>
        </div>
        <Panel icon="bag" title={t("What it needs on {n} acres", { n: acres.toLocaleString(locale) })} badge={<DataBadge kind="guidance" />}>
          <NeedsList crop={crop} acres={acres} />
          <NeedsSources crops={[crop]} />
        </Panel>
        <Panel icon="book" title={t("How to grow it")} badge={<DataBadge kind="guidance" />}>
          {HANDBOOK_SECTIONS.map((title, i) => (
            <p className="stage-text" key={title[0]}><b>{pick(title, lang)}:</b> {pick(HANDBOOK[crop][i + 1], lang)}</p>
          ))}
          <p className="stage-text"><b>{t("Soil")}:</b> {t("We have no checked soil limits for this crop. Use a soil test.")}</p>
        </Panel>
        <Panel icon="clock" title={t("Growth stages")} badge={<DataBadge kind="guidance" />}>
          <ol className="stage-cards">
            {STAGES_OF[crop].map((name, i) => (
              <li key={name} className="card">
                <b>{t(name)}</b>
                <small className="muted">{t("Day {a} to {b}", { a: i ? STAGE_END_DAYS[crop][i - 1] + 1 : 0, b: STAGE_END_DAYS[crop][i] })}</small>
                <p>{t(FOOD_BY_STAGE[i])}</p>
                <p>{t(LOOK_BY_STAGE[i])}</p>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel icon="leaf" title={t("Other crops and more help")}>
          <PageLinks ids={["crops", "handbook"]} onNavigate={onNavigate} />
        </Panel>
      </div>
    </>
  );
}

export default CropTypesPage;
