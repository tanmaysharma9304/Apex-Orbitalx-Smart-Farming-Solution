import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import { pick } from "../data/crops";
import { SCHEMES } from "../data/schemes";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// Original Schemes page: central government schemes with links to their
// official websites. Summaries are GENERAL GUIDANCE; details change.
function SchemesPage() {
  const { t, lang } = useLanguage();
  return (
    <>
      <PageHeader title={t("Schemes")} subtitle={t("Government help for farmers")} />
      <div className="work">
        <section className="panel notice-panel">
          <DataBadge kind="guidance" />
          <p>{t("Details can change. Always verify eligibility and dates on the official website before applying.")}</p>
        </section>
        <div className="g2 g2-auto">
          {SCHEMES.map(([name, url, benefit, who]) => (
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
        <p className="muted small-note">
          {t("For help applying, visit your Raitha Samparka Kendra in Sindhanur or call the Kisan Call Centre (free): 1800-180-1551.")}
        </p>
      </div>
    </>
  );
}

export default SchemesPage;
