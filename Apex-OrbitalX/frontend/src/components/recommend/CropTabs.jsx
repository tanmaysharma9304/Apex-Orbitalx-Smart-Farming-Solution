import { JOURNEY_CROPS } from "../../config/lifecycle";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import CropArt from "./CropArt";

// Picture buttons to look at one crop. It does not change the farmer's crop.
function CropTabs({ crop, onChange }) {
  const { t, lang } = useLanguage();
  return (
    <div className="crop-tabs" role="group" aria-label={t("Crop")}>
      {JOURNEY_CROPS.map((id) => (
        <button key={id} type="button" aria-pressed={crop === id} onClick={() => onChange(id)}>
          <CropArt crop={id} />{pick(CROPS.find((c) => c.id === id).names, lang)}
        </button>
      ))}
    </div>
  );
}

export default CropTabs;
