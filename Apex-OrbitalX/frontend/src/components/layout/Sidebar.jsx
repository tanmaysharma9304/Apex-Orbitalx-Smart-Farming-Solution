import logo from "../../assets/brand/apex-orbitalx-logo.png";
import { NAV_ITEMS } from "../../config/navigation";
import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "../ui/Icon";

// Navy rail with the official logo and the main menu (original .side/.nav markup).
// On screens <= 900px the original CSS turns it into a slide-in drawer (.side.open).
function Sidebar({ currentPage, open, onNavigate }) {
  const { t } = useLanguage();

  return (
    <aside className={`side${open ? " open" : ""}`} id="side" aria-label="Main navigation">
      <img
        className="logo"
        src={logo}
        width="520"
        height="198"
        alt="APEX ORBITALX — From Space to Intelligent Insights"
      />
      <nav className="nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={currentPage === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon name={item.icon} />
            <span>{t(item.label)}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}

export default Sidebar;
