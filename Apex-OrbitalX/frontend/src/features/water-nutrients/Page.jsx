import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import RainAhead from "../../components/lifecycle/RainAhead";
import StagePage from "../../components/lifecycle/StagePage";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import InputRecords from "./InputRecords";
import NutrientStatus from "./NutrientStatus";
import WaterGuide from "./WaterGuide";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();
  const [soilTest] = useFarmerStorage("soil", null);

  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {!crop && <NeedsCrop />}
      <div className="g2 g2-auto">
        {crop && <WaterGuide crop={crop} />}
        <RainAhead />
      </div>
      <div className="g2 g2-auto">
        {crop && <OfficialNotes crop={crop} topic="water" />}
        <NutrientStatus soilTest={soilTest} onNavigate={onNavigate} />
      </div>
      {crop && <InputRecords key={crop} crop={crop} />}
    </StagePage>
  );
}

export default Page;
