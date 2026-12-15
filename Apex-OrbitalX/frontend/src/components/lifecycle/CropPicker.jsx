import { JOURNEY_CROPS } from "../../config/lifecycle";
import { useJourney } from "../../context/JourneyContext";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";

// One crop choice for the whole journey (Paddy, Wheat or Sugarcane).
function CropPicker({ className = "" }) {
  const { t, lang } = useLanguage();
  const { crop, setCrop } = useJourney();

  return (
    <label className={`field crop-picker ${className}`.trim()}>
      <span>{t("My crop")}</span>
      <select value={crop || ""} onChange={(e) => setCrop(e.target.value)}>
        <option value="">{t("Select a crop")}</option>
        {JOURNEY_CROPS.map((id) => (
          <option key={id} value={id}>{pick(CROPS.find((c) => c.id === id).names, lang)}</option>
        ))}
      </select>
    </label>
  );
}

export default CropPicker;
