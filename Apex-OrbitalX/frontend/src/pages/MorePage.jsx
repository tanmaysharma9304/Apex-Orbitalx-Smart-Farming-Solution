import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { STAGES } from "../config/lifecycle";
import { NAV_GROUPS, NAV_SECTIONS } from "../config/navigation";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// Everything that is not in the short menu.
function MorePage({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <>
      <PageHeader title={t("More tools")} subtitle={t("Extra pages for farmers who want more detail")} />
      <div className="work more-grid">
        <Panel icon="sprout" title={t("My Crop Journey")}><PageLinks ids={STAGES.map((s) => s.id)} onNavigate={onNavigate} /></Panel>
        {NAV_SECTIONS.map((s) => (
          <Panel key={s.id} icon={s.icon} title={t(s.label)}><PageLinks ids={NAV_GROUPS[s.id].map((p) => p.id)} onNavigate={onNavigate} /></Panel>
        ))}
        <Panel icon="gear" title={t("Settings")}><PageLinks ids={["settings", "profile"]} onNavigate={onNavigate} /></Panel>
      </div>
    </>
  );
}

export default MorePage;
