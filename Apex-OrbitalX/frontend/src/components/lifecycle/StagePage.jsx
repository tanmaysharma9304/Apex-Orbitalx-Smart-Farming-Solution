import { STAGES } from "../../config/lifecycle";
import { findPage } from "../../config/navigation";
import { useJourney } from "../../context/JourneyContext";
import { useLanguage } from "../../i18n/LanguageContext";
import PageHeader from "../../pages/PageHeader";
import Icon from "../ui/Icon";
import Panel from "../ui/Panel";
import CropPicker from "./CropPicker";
import StageSteps from "./StageSteps";

// The frame every lifecycle stage shares. A stage passes its own panels as children.
function StagePage({ stage, onNavigate, children }) {
  const { t } = useLanguage();
  const { stage: myStage, setStage } = useJourney();
  const index = STAGES.findIndex((s) => s.id === stage.id);
  const previous = STAGES[index - 1];
  const next = STAGES[index + 1];
  const isMine = myStage?.id === stage.id;

  return (
    <>
      <PageHeader title={t(stage.label)} subtitle={t("Step {n} of {total}", { n: index + 1, total: STAGES.length })} />
      <div className="work">
        <StageSteps currentId={stage.id} onNavigate={onNavigate} />

        <section className="panel stage-bar">
          <p>{t(stage.about)}</p>
          <CropPicker />
          <button type="button" className={`btn${isMine ? " ghost" : ""}`} aria-pressed={isMine}
            onClick={() => setStage(isMine ? null : stage.id)}>
            {isMine && <Icon name="check" />}
            {isMine ? t("I am at this step") : t("Mark as my current step")}
          </button>
        </section>

        {children}

        <div className="g2 g2-auto">
          <Panel icon="check" title={t("What you can use now")}>
            <div className="flist">
              {stage.uses.map((use) => {
                const page = findPage(use.page || use);
                return (
                  <button key={use.label || page.id} type="button" onClick={() => onNavigate(page.id)}>
                    <span>
                      <b>{t(use.label || page.label)}</b>
                      {use.label && <small className="muted stage-where">{t("On the {page} page", { page: t(page.label) })}</small>}
                    </span>
                    <Icon name="arrow" />
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel icon="clock" title={t("What will be added here")} badge={<span className="pill Medium">{t("Planned")}</span>}>
            <ul className="stage-planned">
              {stage.planned.map((text) => <li key={text}>{t(text)}</li>)}
            </ul>
          </Panel>
        </div>

        <div className="stage-move">
          {previous && (
            <button type="button" className="btn ghost" onClick={() => onNavigate(previous.id)}>
              {t("Previous: {step}", { step: t(previous.label) })}
            </button>
          )}
          {next && (
            <button type="button" className="btn ghost stage-next" onClick={() => onNavigate(next.id)}>
              {t("Next: {step}", { step: t(next.label) })}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export default StagePage;
