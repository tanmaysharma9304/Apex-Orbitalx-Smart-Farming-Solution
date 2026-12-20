import DataBadge from "../../components/ui/DataBadge";
import Icon from "../../components/ui/Icon";
import Panel from "../../components/ui/Panel";
import { pick } from "../../data/crops";
import { SOIL_LEVELS } from "../../data/soilGuide";
import { useLanguage } from "../../i18n/LanguageContext";
import { SOIL_FIELDS, parseSoil, rateSoil } from "../../lib/soil";

const PILLS = ["Poor", "Fair", "Good"];

// Nutrient levels from the farmer's own soil test. Never from the area
// estimate, and never a dose: we have no checked dose for any crop.
function NutrientStatus({ soilTest, onNavigate }) {
  const { t, lang } = useLanguage();
  const { nutrients } = rateSoil(parseSoil(soilTest).values);

  if (nutrients.length === 0) {
    return (
      <Panel icon="bag" title={t("Nutrients in your soil")}>
        <p className="stage-text">{t("Only a soil test can show what your field needs. Add the values from your Soil Health Card to see them here.")}</p>
        <button type="button" className="btn stage-action" onClick={() => onNavigate("soil")}>{t("Add soil test values")}</button>
        <p className="muted small-note">{t("No card? Ask your Raitha Samparka Kendra about a soil test.")}</p>
      </Panel>
    );
  }
  return (
    <Panel
      icon="bag"
      title={t("Nutrients in your soil")}
      badge={<DataBadge kind="input" />}
      action={<button type="button" className="link" onClick={() => onNavigate("soil")}>{t("View Details")} <Icon name="arrow" /></button>}
    >
      <dl className="facts">
        {nutrients.map((n) => (
          <div key={n.id}>
            <dt>{t(SOIL_FIELDS.find((f) => f.id === n.id).label)}</dt>
            <dd>{n.value} {n.unit} <span className={`pill ${PILLS[n.level]}`}>{pick(SOIL_LEVELS[n.level], lang)}</span></dd>
          </div>
        ))}
      </dl>
      <p className="muted small-note">
        {t("Levels follow common Soil Health Card ranges. The app does not work out doses from your test: show your card to your Raitha Samparka Kendra and ask how much to use.")}
      </p>
    </Panel>
  );
}

export default NutrientStatus;
