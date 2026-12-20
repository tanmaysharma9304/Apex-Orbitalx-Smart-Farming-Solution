import { STAGES_OF } from "../../data/cropTasks";
import { useLanguage } from "../../i18n/LanguageContext";

// The four growth stages with the current one marked.
function StageBar({ crop, index }) {
  const { t } = useLanguage();
  return (
    <ol className="grow-steps" aria-label={t("Growth stage")}>
      {STAGES_OF[crop].map((name, i) => (
        <li key={name} className={i < index ? "done" : i === index ? "now" : ""} aria-current={i === index ? "step" : undefined}>
          {t(name)}
        </li>
      ))}
    </ol>
  );
}

export default StageBar;
