import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import StagePage from "../../components/lifecycle/StagePage";
import HazardRiskPanel from "../../components/widgets/HazardRiskPanel";
import { useJourney } from "../../context/JourneyContext";
import FieldLog from "./FieldLog";
import GrowthNow from "./GrowthNow";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();

  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {!crop && <NeedsCrop />}
      <div className="g2 g2-auto">
        {crop && <GrowthNow crop={crop} onNavigate={onNavigate} />}
        <HazardRiskPanel onNavigate={onNavigate} />
      </div>
      {crop && <FieldLog key={crop} crop={crop} />}
    </StagePage>
  );
}

export default Page;
