import Checklist from "../../components/lifecycle/Checklist";
import { useLanguage } from "../../i18n/LanguageContext";
import { buildChecklist } from "./checklist";

function PrepareChecklist({ crop, resources, hasSoilTest }) {
  const { t } = useLanguage();
  return (
    <Checklist
      title={t("Before you sow")}
      note={t("This list helps you plan. It does not tell you how deep to plough or how much fertilizer to use.")}
      storageKey="prepare"
      crop={crop}
      items={buildChecklist({ crop, resources, hasSoilTest })}
    />
  );
}

export default PrepareChecklist;
