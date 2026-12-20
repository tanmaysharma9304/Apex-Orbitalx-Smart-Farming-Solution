import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { CAPABILITIES, STATUS } from "../config/capabilities";
import { NAV_SECTIONS } from "../config/navigation";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

const GROUPS = [{ id: "journey", label: "My Crop Journey", icon: "sprout" }, ...NAV_SECTIONS];

// Every feature of the app by category, with what works and what does not yet.
function FeaturesPage({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <>
      <PageHeader title={t("All Features")} subtitle={t("What works today and what is still missing")} />
      <div className="work">
        {GROUPS.map((group) => {
          const list = CAPABILITIES.filter((c) => c.group === group.id);
          return list.length > 0 && (
            <Panel key={group.id} icon={group.icon} title={t(group.label)}>
              <ul className="crop-compare">
                {list.map((c) => {
                  const [label, tone] = STATUS[c.status];
                  return (
                    <li key={c.id} className="card">
                      <div className="field-head"><h4>{t(c.name)}</h4><span className={`pill ${tone}`}>{t(label)}</span></div>
                      <p className="stage-text">{t(c.has)}</p>
                      {c.missing && <p className="stage-text muted"><b>{t("Not yet:")}</b> {t(c.missing)}</p>}
                      <PageLinks ids={c.pages} onNavigate={onNavigate} />
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>
    </>
  );
}

export default FeaturesPage;
