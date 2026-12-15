import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import RainAhead from "../../components/lifecycle/RainAhead";
import StagePage from "../../components/lifecycle/StagePage";
import { useJourney } from "../../context/JourneyContext";
import SowingRecordForm from "./SowingRecordForm";
import SowingTimes from "./SowingTimes";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();

  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {crop ? (
        <>
          <SowingTimes crop={crop} />
          <div className="g2 g2-auto">
            <OfficialNotes crop={crop} topic="sow" />
            <RainAhead />
          </div>
          <SowingRecordForm key={crop} crop={crop} />
        </>
      ) : <NeedsCrop />}
    </StagePage>
  );
}

export default Page;
