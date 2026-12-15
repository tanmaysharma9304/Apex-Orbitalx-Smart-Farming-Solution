import { useState } from "react";
import Checklist from "../../components/lifecycle/Checklist";
import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import RainAhead from "../../components/lifecycle/RainAhead";
import StagePage from "../../components/lifecycle/StagePage";
import Panel from "../../components/ui/Panel";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { RESOURCES_KEY } from "../../lib/farmResources";
import { formatDate, parseISODate, toISODate } from "../../lib/format";
import { SOWING_KEY, dateError, sowingDateOf } from "../../lib/sowing";
import HarvestPlan from "./HarvestPlan";
import HarvestTime from "./HarvestTime";
import { harvestChecklist, harvestWindow } from "./harvest";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();
  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {crop ? <CropHarvest key={crop} crop={crop} onNavigate={onNavigate} /> : <NeedsCrop />}
    </StagePage>
  );
}

function CropHarvest({ crop, onNavigate }) {
  const { t, locale } = useLanguage();
  const [now] = useState(() => Date.now());
  const [growth] = useFarmerStorage("growth", null);
  const [sowing] = useFarmerStorage(SOWING_KEY, null);
  const [resources] = useFarmerStorage(RESOURCES_KEY, null);

  const saved = sowingDateOf(crop, growth, sowing);
  const sowingDate = dateError(crop, saved, now) ? null : saved;
  const harvest = sowingDate ? harvestWindow(crop, sowingDate, now) : null;
  const tooEarlyForRain = harvest && toISODate(now) < harvest.rainFrom;

  return (
    <>
      <div className="g2 g2-auto">
        <HarvestTime crop={crop} harvest={harvest} sowingDate={sowingDate}
          transplanted={sowing?.[crop]?.method === "transplant"} onNavigate={onNavigate} />
        {tooEarlyForRain ? (
          <Panel icon="cloud" title={t("Rain at harvest")}>
            <p className="stage-text">
              {t("It is too early for a forecast. Rain for the next days will show here from {date}.", {
                date: formatDate(parseISODate(harvest.rainFrom), locale, { day: "numeric", month: "short", year: "numeric" }),
              })}
            </p>
          </Panel>
        ) : <RainAhead />}
      </div>
      <HarvestPlan crop={crop} harvest={harvest} sowingDate={sowingDate} />
      <Checklist
        title={t("Before you harvest")}
        note={t("This list helps you plan. It does not tell you when your crop is ripe.")}
        storageKey="harvestChecklist"
        crop={crop}
        items={harvestChecklist(crop, resources)}
      />
      <OfficialNotes crop={crop} topic="harvest" />
    </>
  );
}

export default Page;
