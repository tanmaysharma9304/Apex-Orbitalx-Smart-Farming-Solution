import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { pick } from "../../data/crops";
import { HANDBOOK } from "../../data/handbook";
import { useLanguage } from "../../i18n/LanguageContext";

// The Handbook's watering text. For young paddy our two older guides disagree
// and we have no checked source to choose between them, so we say so.
function WaterGuide({ crop }) {
  const { t, lang } = useLanguage();

  return (
    <Panel icon="drop" title={t("When to water")} badge={<DataBadge kind="guidance" />}>
      <p className="stage-text">{t("Handbook")}: {pick(HANDBOOK[crop][2], lang)}</p>
      {crop === "Paddy" && (
        <p className="stage-text">
          <b>{t("Our guides do not agree about young paddy.")}</b>{" "}
          {t("The Handbook says to keep standing water, but Crop Growth says moist, not flooded. Ask your Raitha Samparka Kendra how much water to keep.")}
        </p>
      )}
      <p className="muted small-note">
        {t("General guidance, not a schedule for your field. Soil, weather and water supply change what your crop needs.")}
      </p>
    </Panel>
  );
}

export default WaterGuide;
