import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "../ui/Icon";

// Phones and small tablets: the five main pages. The menu button has the rest.
function BottomNav({ currentPage, onNavigate }) {
  const { t } = useLanguage();
  const item = (label, icon, page) => (
    <button type="button" aria-current={currentPage === page ? "page" : undefined} onClick={() => onNavigate(page)}>
      <Icon name={icon} /><span>{t(label)}</span>
    </button>
  );

  return (
    <nav className="bottom-nav" aria-label={t("Quick menu")}>
      {item("Home", "home", "home")}
      {item("My Farm", "pin", "farm")}
      {item("Crops", "sprout", "recommend")}
      {item("Today", "check", "daily")}
      {item("Alerts", "bell", "alerts")}
    </nav>
  );
}

export default BottomNav;
