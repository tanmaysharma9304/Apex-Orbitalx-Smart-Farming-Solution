import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import StagePage from "../../components/lifecycle/StagePage";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { RESOURCES_KEY } from "../../lib/farmResources";
import FarmSummary from "./FarmSummary";
import PrepareChecklist from "./PrepareChecklist";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();
  const [resources] = useFarmerStorage(RESOURCES_KEY, null);
  const [soilTest] = useFarmerStorage("soil", null);

  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {crop ? <PrepareChecklist crop={crop} resources={resources} hasSoilTest={!!soilTest} /> : <NeedsCrop />}
      <div className="g2 g2-auto">
        <FarmSummary resources={resources} onNavigate={onNavigate} />
        {crop && <OfficialNotes crop={crop} topic="land" />}
      </div>
    </StagePage>
  );
}

export default Page;
