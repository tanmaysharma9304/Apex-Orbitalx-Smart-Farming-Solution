import { useState } from "react";
import logo from "../../assets/brand/apex-orbitalx-logo.png";
import { STAGES } from "../../config/lifecycle";
import { NAV_GROUPS } from "../../config/navigation";
import { useLanguage } from "../../i18n/LanguageContext";
import CropPicker from "../lifecycle/CropPicker";
import Icon from "../ui/Icon";

// Navy rail with the official logo and the main menu (original .side/.nav markup).
// On screens <= 900px the original CSS turns it into a slide-in drawer (.side.open).
function Sidebar({ currentPage, open, onNavigate }) {
  const { t } = useLanguage();
  // Tools open by themselves when one of them is the current page,
  // until the farmer opens or closes the group.
  const [toolsChoice, setToolsChoice] = useState(null);
  const toolsOpen = toolsChoice ?? NAV_GROUPS.tools.some((item) => item.id === currentPage);

  const link = (item, mark) => (
    <button
      key={item.id}
      type="button"
      aria-current={currentPage === item.id ? "page" : undefined}
      onClick={() => onNavigate(item.id)}
    >
      {mark || <Icon name={item.icon} />}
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
        {NAV_GROUPS.main.map((item) => link(item))}

        <h2 className="nav-head">{t("My Crop Journey")}</h2>
        <CropPicker className="nav-crop" />
        {STAGES.map((s) => link(s, <span className="stage-num" aria-hidden="true">{s.number}</span>))}

        <button type="button" className="nav-head nav-toggle" aria-expanded={toolsOpen} aria-controls="nav-tools"
          onClick={() => setToolsChoice(!toolsOpen)}>
          <span>{t("Tools")}</span>
          <Icon name="chev" className={toolsOpen ? "up" : ""} />
        </button>
        <div id="nav-tools" className="nav-group" hidden={!toolsOpen}>
          {NAV_GROUPS.tools.map((item) => link(item))}
        </div>

        <h2 className="nav-head">{t("My Farm")}</h2>
        {NAV_GROUPS.farm.map((item) => link(item))}
      </nav>
    </aside>
  );
}

export default Sidebar;
