import { useState } from "react";
import Checklist from "../components/lifecycle/Checklist";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import { LinkList } from "../components/ui/NotConnected";
import Panel from "../components/ui/Panel";
import { pick } from "../data/crops";
import { APPLY_STEPS, INSTITUTIONS, SCHEMES, SCHEME_NEEDS } from "../data/schemes";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// Original Schemes page: central government schemes with links to their
// official websites. Summaries are GENERAL GUIDANCE; details change.
function SchemesPage() {
  const { t, lang } = useLanguage();
  const [need, setNeed] = useState("all");
  const names = SCHEME_NEEDS.find(([id]) => id === need)?.[2];
  const shown = SCHEMES.filter(([name]) => !names || names.includes(name));
  return (
    <>
      <PageHeader title={t("Schemes")} subtitle={t("Government help for farmers")} />
      <div className="work">
        <section className="panel notice-panel">
          <DataBadge kind="guidance" />
          <p>{t("Details can change. Always verify eligibility and dates on the official website before applying.")}</p>
        </section>
        <div className="tabs" role="group" aria-label={t("What do you need help with?")}>
          {[["all", "All"], ...SCHEME_NEEDS].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={need === id} onClick={() => setNeed(id)}>{t(label)}</button>
          ))}
        </div>
        <div className="g2 g2-auto">
          {shown.map(([name, url, benefit, who]) => (
            <section key={name} className="panel scheme">
              <div className="ph"><h3 className="s"><Icon name="doc" />{name}</h3></div>
              <p><b>{t("Benefit")}:</b> {pick(benefit, lang)}</p>
              <p><b>{t("Who can apply")}:</b> {pick(who, lang)}</p>
              <a className="link" href={url} target="_blank" rel="noopener noreferrer">
                {t("Official website")} <Icon name="arrow" />
              </a>
            </section>
          ))}
        </div>
        <div className="g2 g2-auto">
          <Checklist title={t("How to apply")} storageKey="schemeSteps" crop="all" items={APPLY_STEPS}
            note={t("This app cannot apply for you or check an application.")} />
          <Panel icon="user" title={t("Offices and websites that help")} badge={<DataBadge kind="guidance" />}>
            <LinkList links={INSTITUTIONS} />
          </Panel>
        </div>
        <p className="muted small-note">
          {t("For help applying, visit your Raitha Samparka Kendra in Sindhanur or call the Kisan Call Centre (free): 1800-180-1551.")}
        </p>
      </div>
    </>
  );
}

export default SchemesPage;
