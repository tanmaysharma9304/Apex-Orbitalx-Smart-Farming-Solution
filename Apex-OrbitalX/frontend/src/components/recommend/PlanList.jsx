import { useState } from "react";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import { startValue } from "../../lib/farm";
import { formatDate, monthYear, parseISODate } from "../../lib/format";
import { bestDate } from "../../lib/sowDate";
import CropArt from "./CropArt";

// When to sow each crop that fits the farmer's answers, and for how many months.
// Tapping one calls onPick({ start, months }).
function PlanList({ plans, chosen, onPick }) {
  const { t, lang, locale } = useLanguage();
  const [now] = useState(() => new Date());
  if (!plans.length) return <p className="stage-text">{t("No crop fits your water and resources in any month. Go back and check your answers.")}</p>;
  return (
    <div className="plans">
      <p className="stage-text">{t("Times that fit your answers. Tap one to use it:")}</p>
      <ul>
        {plans.map(({ crop, months, sow, harvest, late }) => {
          const start = startValue(sow);
          const day = formatDate(parseISODate(bestDate(crop, sow, now).date), locale, { day: "numeric", month: "long", year: "numeric" });
          return (
            <li key={crop}>
              <button type="button" aria-pressed={start === startValue(chosen.start) && months === chosen.months} onClick={() => onPick({ start, months })}>
                <CropArt crop={crop} />
                <span>
                  <b>{pick(CROPS.find((c) => c.id === crop).names, lang)} · {t("{n} months", { n: months })}</b>
                  <small>{t("Sow on {sow}, harvest around {harvest}", { sow: day, harvest: monthYear(harvest, locale) })}</small>
                  {late && <small className="late">{t("Late sowing. Ask the Raitha Samparka Kendra first.")}</small>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted small-note">{t("From simple trial rules, not from an expert.")}</p>
    </div>
  );
}

export default PlanList;
