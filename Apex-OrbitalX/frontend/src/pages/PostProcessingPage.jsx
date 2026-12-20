import { useState } from "react";
import CropTabs from "../components/recommend/CropTabs";
import DataBadge from "../components/ui/DataBadge";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { useJourney } from "../context/JourneyContext";
import { MOISTURE_SOURCE, POST_HARVEST, POST_STEPS } from "../data/postHarvest";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// From the field to the buyer, step by step.
function PostProcessingPage({ onNavigate }) {
  const { t } = useLanguage();
  const { crop: mine } = useJourney();
  const [crop, setCrop] = useState(mine || "Paddy");
  const steps = POST_STEPS.filter((s) => POST_HARVEST[crop][s.id]);

  return (
    <>
      <PageHeader title={t("Post Processing")} subtitle={t("Look after your harvest and earn more from it")} />
      <div className="work">
        <CropTabs crop={crop} onChange={setCrop} />
        <div className="post-steps">
          {steps.map((s, i) => (
            <Panel key={s.id} icon={s.icon} title={`${i + 1}. ${t(s.title)}`}>
              <ul className="stage-planned">{POST_HARVEST[crop][s.id].map((text) => <li key={text}>{t(text)}</li>)}</ul>
            </Panel>
          ))}
        </div>
        <section className="panel notice-panel">
          <DataBadge kind="guidance" />
          <p>
            {t("Common practice. Ask your Raitha Samparka Kendra about your crop.")}{" "}
            {POST_HARVEST[crop].dry && <a href={MOISTURE_SOURCE.href} target="_blank" rel="noopener noreferrer">{t("Moisture limit: {source}", { source: MOISTURE_SOURCE.name })}</a>}
          </p>
        </section>
        <Panel icon="doc" title={t("My harvest and sales")}>
          <PageLinks ids={["after-harvest", "sell", "market"]} onNavigate={onNavigate} />
        </Panel>
      </div>
    </>
  );
}

export default PostProcessingPage;
