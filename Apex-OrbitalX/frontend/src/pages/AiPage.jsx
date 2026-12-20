import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { PREDICTIONS } from "../data/predictions";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// A preview of planned predictions. There is no trained model, so the page
// shows no example result: an invented number could be taken for advice.
function AiPage({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <>
      <PageHeader title={t("AI Predictions")} subtitle={t("Coming Soon")} />
      <div className="work">
        <section className="panel notice-panel">
          <span className="pill Medium">{t("Coming Soon")}</span>
          <p>
            <b>{t("No AI prediction works in this app today.")}</b>{" "}
            {t("No model has been trained. This page only shows what is planned and what is missing.")}
          </p>
        </section>
        <ul className="crop-compare">
          {PREDICTIONS.map((p) => (
            <li key={p.id} className="panel">
              <div className="field-head"><h4>{t(p.name)}</h4><span className="pill Medium">{t("Planned")}</span></div>
              <p className="stage-text">{t(p.would)}</p>
              <dl className="plan-facts">
                <dt>{t("We have")}</dt><dd>{t(p.have)}</dd>
                <dt>{t("Still missing")}</dt><dd>{t(p.missing)}</dd>
              </dl>
            </li>
          ))}
        </ul>
        <div className="g2 g2-auto">
          <Panel icon="info" title={t("When will a prediction appear?")}>
            <p className="stage-text">{t("Only after it has been tested against real harvests from Sindhanur and its errors are known and shown.")}</p>
            <p className="stage-text">{t("Your own harvest and field notes are the kind of records such a test needs. They stay on your device.")}</p>
          </Panel>
          <Panel icon="check" title={t("What you can use now")}>
            <PageLinks ids={["history", "hazards", "choose-crop"]} onNavigate={onNavigate} />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default AiPage;
