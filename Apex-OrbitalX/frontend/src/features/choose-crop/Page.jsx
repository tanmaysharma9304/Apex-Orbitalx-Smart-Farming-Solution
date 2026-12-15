import Checklist from "../../components/lifecycle/Checklist";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import StagePage from "../../components/lifecycle/StagePage";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { RESOURCES_KEY } from "../../lib/farmResources";
import CropCompare from "./CropCompare";
import { cropQuestions } from "./questions";
import stage from "./stage";

function Page({ onNavigate }) {
  const { t } = useLanguage();
  const { crop } = useJourney();
  const [resources] = useFarmerStorage(RESOURCES_KEY, null);

  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      <CropCompare />
      {crop && (
        <>
          <Checklist
            key={crop}
            title={t("Before you decide")}
            note={t("These are questions to settle, not advice for your field.")}
            storageKey="chooseChecklist"
            crop={crop}
            items={cropQuestions(crop, resources)}
          />
          <OfficialNotes crop={crop} topic="choose" />
        </>
      )}
    </StagePage>
  );
}

export default Page;
