import { useLanguage } from "../../i18n/LanguageContext";
import { LEVEL_LABELS, STATE_ICONS, STATE_LABELS } from "../../lib/suitability";
import Icon from "../ui/Icon";

// short: only HIGH, MEDIUM or LOW, for the table.
export function LevelPill({ level, short }) {
  const { t } = useLanguage();
  return <span className={`level ${level}`}>{t(short ? level : LEVEL_LABELS[level])}</span>;
}

export function StateMark({ state }) {
  const { t } = useLanguage();
  return <span className={`state ${state}`}><Icon name={STATE_ICONS[state]} />{t(STATE_LABELS[state])}</span>;
}
