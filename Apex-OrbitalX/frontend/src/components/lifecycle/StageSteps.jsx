import { useEffect, useRef } from "react";
import { STAGES } from "../../config/lifecycle";
import { useLanguage } from "../../i18n/LanguageContext";

// The 8 stages as a row of steps. Every step can be opened at any time.
function StageSteps({ currentId, onNavigate }) {
  const { t } = useLanguage();
  const listRef = useRef(null);

  // On narrow screens the row scrolls sideways: bring the open step into view.
  useEffect(() => {
    const list = listRef.current;
    const step = list?.querySelector('[aria-current="step"]');
    if (step) list.scrollLeft = step.offsetLeft - (list.clientWidth - step.offsetWidth) / 2;
  }, [currentId]);

  return (
    <nav aria-label={t("My Crop Journey")}>
      <ol className="stage-steps" ref={listRef}>
        {STAGES.map((s) => (
          <li key={s.id}>
            <button type="button" aria-current={s.id === currentId ? "step" : undefined} onClick={() => onNavigate(s.id)}>
              <span className="stage-num" aria-hidden="true">{s.number}</span>
              <span>{t(s.label)}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default StageSteps;
