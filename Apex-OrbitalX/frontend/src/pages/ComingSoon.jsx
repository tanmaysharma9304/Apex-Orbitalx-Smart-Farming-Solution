import Icon from "../components/ui/Icon";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// Honest placeholder for pages that are not built yet. It explains what the
// page will do and, where relevant, why the original's version was not kept
// (for example because it showed invented data).
function ComingSoon({ page, onNavigate, title, subtitle }) {
  const { t } = useLanguage();
  const when = page.plannedFor;

  return (
    <>
      <PageHeader title={title || t(page.label)} subtitle={subtitle || t("Coming in {when}", { when })} />
      <div className="work">
        <section className="panel soon-panel">
          <div className="ph">
            <h3 className="s">
              <Icon name={page.icon} />
              {t("Coming soon")}
            </h3>
            <span className="pill Medium">{when}</span>
          </div>

          {page.about && (
            <>
              <h4 className="soon-h">{t("What this page will do")}</h4>
              <p className="soon-p">{page.about}</p>
            </>
          )}
          {page.why && (
            <>
              <h4 className="soon-h">{t("Why it is not available yet")}</h4>
              <p className="soon-p">{page.why}</p>
            </>
          )}

          {page.id !== "home" && (
            <div className="soon-actions">
              <button type="button" className="btn ghost" onClick={() => onNavigate("home")}>
                {t("Go to Home")}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export default ComingSoon;
