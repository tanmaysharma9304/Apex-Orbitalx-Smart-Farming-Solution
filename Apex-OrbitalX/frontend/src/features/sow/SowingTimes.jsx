import { useState } from "react";
import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { SOWING_CALENDAR, cropName } from "../../data/cropCalendar";
import { pick } from "../../data/crops";
import { HANDBOOK } from "../../data/handbook";
import { useLanguage } from "../../i18n/LanguageContext";
import { monthName } from "../../lib/format";

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

// The usual sowing months and the Handbook text for one crop.
function SowingTimes({ crop }) {
  const { t, lang, locale } = useLanguage();
  const [month] = useState(() => new Date().getMonth() + 1);
  const entry = SOWING_CALENDAR.find((c) => c.id === crop);
  const usual = entry.months.includes(month);
  // The first usual month after this one, going round the year.
  const next = MONTHS.map((i) => ((month + i - 1) % 12) + 1).find((m) => entry.months.includes(m));
  const words = { month: monthName(month, locale), crop: cropName(entry, lang), next: monthName(next, locale) };

  return (
    <Panel icon="cal" title={t("Usual sowing months")} badge={<DataBadge kind="guidance" />}>
      <ol className="months">
        {MONTHS.map((m) => (
          <li key={m} className={entry.months.includes(m) ? "usual" : undefined} aria-current={m === month ? "date" : undefined}>
            {monthName(m, locale)}
          </li>
        ))}
      </ol>
      <p className="stage-text">
        <b>
          {usual
            ? t("{month} is a usual sowing month for {crop}.", words)
            : t("{month} is not a usual sowing month for {crop}. The next one is {next}.", words)}
        </b>
      </p>
      <p className="stage-text">{t("Handbook")}: {pick(HANDBOOK[crop][1], lang)}</p>
      <p className="muted small-note">
        {t("Guides can give different dates. This is not a recommendation for your field: confirm the date, variety and seed with your Raitha Samparka Kendra.")}
      </p>
    </Panel>
  );
}

export default SowingTimes;
