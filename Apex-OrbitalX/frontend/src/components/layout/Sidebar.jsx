import logo from "../../assets/brand/apex-orbitalx-logo.png";
import { NAV_GROUPS } from "../../config/navigation";
import { useLanguage } from "../../i18n/LanguageContext";
import Icon from "../ui/Icon";

// The logo and a short menu: five main pages, four farm services, and one link
// to everything else. On screens <= 900px it is a slide-in drawer (.side.open).
function Sidebar({ currentPage, open, onNavigate }) {
  const { t } = useLanguage();
  const link = (item) => (
    <button key={item.id} type="button" aria-current={currentPage === item.id ? "page" : undefined} onClick={() => onNavigate(item.id)}>
      <Icon name={item.icon} />
      <span>{t(item.label)}</span>
    </button>
  );

  return (
    <aside className={`side${open ? " open" : ""}`} id="side" aria-label={t("Main menu")}>
      <img
        className="logo"
        src={logo}
        width="520"
        height="198"
        alt="APEX ORBITALX — From Space to Intelligent Insights"
      />
      <nav className="nav">
        {NAV_GROUPS.main.map(link)}
        <h2 className="nav-head">{t("Farm services")}</h2>
        {NAV_GROUPS.services.map(link)}
        <div className="nav-end">{link(NAV_GROUPS.end[0])}</div>
      </nav>
    </aside>
  );
}

export default Sidebar;
