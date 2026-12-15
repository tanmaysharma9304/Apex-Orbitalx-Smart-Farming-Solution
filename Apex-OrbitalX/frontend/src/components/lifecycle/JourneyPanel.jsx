import { STAGES } from "../../config/lifecycle";
import { useJourney } from "../../context/JourneyContext";
import { useLanguage } from "../../i18n/LanguageContext";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import CropPicker from "./CropPicker";

// Home: the farmer's crop, current step and the step after it.
function JourneyPanel({ onNavigate }) {
  const { t } = useLanguage();
  const { stage } = useJourney();
  const next = stage ? STAGES[stage.number] : null;

  return (
    <section className="panel" aria-labelledby="journey-title">
      <div className="ph">
        <h3 className="s" id="journey-title"><Icon name="sprout" />{t("My Crop Journey")}</h3>
        <DataBadge kind="input" />
      </div>
      <div className="stage-bar">
        <CropPicker />
        <p>
          <b>{stage ? t("Current step: {step}", { step: `${stage.number}. ${t(stage.label)}` }) : t("You have not marked your current step yet.")}</b>
          {next && <span className="muted stage-where">{t("Next: {step}", { step: t(next.label) })}</span>}
        </p>
        <button type="button" className="btn" onClick={() => onNavigate((stage || STAGES[0]).id)}>
          {stage ? t("Open this step") : t("Start the journey")}
        </button>
      </div>
    </section>
  );
}

export default JourneyPanel;
