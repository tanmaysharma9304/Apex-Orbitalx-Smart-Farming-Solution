import { useState } from "react";
import DataBadge from "../../components/ui/DataBadge";
import Icon from "../../components/ui/Icon";
import Panel from "../../components/ui/Panel";
import { JOURNEY_CROPS } from "../../config/lifecycle";
import { useJourney } from "../../context/JourneyContext";
import { SOWING_CALENDAR } from "../../data/cropCalendar";
import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import { monthName } from "../../lib/format";

// The same facts for each crop, side by side. No score, no ranking and no
// "best" crop: the app has no field data that could support one.
function CropCompare() {
  const { t, lang, locale } = useLanguage();
  const { crop: chosen, setCrop } = useJourney();
  const [month] = useState(() => new Date().getMonth() + 1);

  return (
    <Panel icon="leaf" title={t("Compare the crops")} badge={<DataBadge kind="guidance" />}>
      <p className="stage-text">{t("The order is not a ranking. The app cannot say which crop is best for your field.")}</p>
      <ul className="crop-compare">
        {JOURNEY_CROPS.map((id) => {
          const crop = CROPS.find((c) => c.id === id);
          const { months } = SOWING_CALENDAR.find((c) => c.id === id);
          const name = pick(crop.names, lang);
          const mine = chosen === id;
          const facts = [
            ["Season", crop.seasons.map((s) => t(s)).join(", ")],
            ["Usual sowing months", months.map((m) => monthName(m, locale)).join(", ")],
            ["Sowing to harvest", t("{n} days", { n: crop.days })],
            ["Water need", t(crop.water)],
          ];
          return (
            <li key={id} className={`card${mine ? " mine" : ""}`}>
              <h4>{name}</h4>
              <dl className="facts">
                {facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}
              </dl>
              {months.includes(month) && (
                <p className="small-note">{t("{month} is a usual sowing month for {crop}.", { month: monthName(month, locale), crop: name })}</p>
              )}
              <button type="button" className={`btn${mine ? "" : " ghost"}`} aria-pressed={mine} onClick={() => setCrop(id)}>
                {mine && <Icon name="check" />}
                {mine ? t("My crop") : t("Choose {crop}", { crop: name })}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted small-note">
        {t("Typical values for the region. Guides can give different dates: ask your Raitha Samparka Kendra before you decide.")}
      </p>
    </Panel>
  );
}

export default CropCompare;
