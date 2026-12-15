import { STAGES, findStage } from "../../config/lifecycle";
import { useJourney } from "../../context/JourneyContext";
import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "../ui/Icon";

// Phones and small tablets: the four main places. "More" opens the full menu.
function BottomNav({ currentPage, sideOpen, onOpenSide, onNavigate }) {
  const { t } = useLanguage();
  const { stage } = useJourney();
  const inJourney = !!findStage(currentPage);
  const item = (label, icon, active, page) => (
    <button type="button" aria-current={active ? "page" : undefined} onClick={() => onNavigate(page)}>
      <Icon name={icon} /><span>{t(label)}</span>
    </button>
  );

  return (
    <nav className="bottom-nav" aria-label={t("Quick menu")}>
      {item("Home", "home", currentPage === "home", "home")}
      {item("Today", "check", currentPage === "today", "today")}
      {item("My Crop", "sprout", inJourney, (stage || STAGES[0]).id)}
      <button type="button" aria-controls="side" aria-expanded={sideOpen} onClick={onOpenSide}>
        <Icon name="menu" /><span>{t("More")}</span>
      </button>
    </nav>
  );
}

export default BottomNav;
