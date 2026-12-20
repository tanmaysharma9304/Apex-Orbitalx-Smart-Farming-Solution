import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "../ui/Icon";

// Shown where the farm details are needed first.
function NeedsFarm({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <section className="panel ask-card">
      <Icon name="pin" />
      <h3>{t("Tell us about your farm first")}</h3>
      <p>{t("We ask only 4 things: location, resources, land and time.")}</p>
      <button type="button" className="btn big" onClick={() => onNavigate("farm")}>{t("Set up my farm")}</button>
    </section>
  );
}

export default NeedsFarm;
