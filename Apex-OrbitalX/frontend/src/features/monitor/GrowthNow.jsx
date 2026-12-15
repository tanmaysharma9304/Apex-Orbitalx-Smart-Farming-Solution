import { useState } from "react";
import DataBadge from "../../components/ui/DataBadge";
import Icon from "../../components/ui/Icon";
import Panel from "../../components/ui/Panel";
import { pick } from "../../data/crops";
import { STAGE_END_DAYS, STAGE_NAMES, stageAt } from "../../data/growthStages";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, parseISODate } from "../../lib/format";
import { SOWING_KEY, dateError, daysSince, sowingDateOf } from "../../lib/sowing";

// Growth stage worked out from the farmer's sowing date and typical durations.
function GrowthNow({ crop, onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const [now] = useState(() => Date.now());
  const [growth] = useFarmerStorage("growth", null);
  const [sowing] = useFarmerStorage(SOWING_KEY, null);
  const iso = sowingDateOf(crop, growth, sowing);

  if (dateError(crop, iso, now)) {
    return (
      <Panel icon="sprout" title={t("Growth stage")}>
        <p className="stage-text">{t("Add your sowing date to see the growth stage.")}</p>
        <button type="button" className="btn stage-action" onClick={() => onNavigate("sow")}>{t("Add sowing date")}</button>
      </Panel>
    );
  }

  const days = daysSince(iso, now);
  const stage = stageAt(crop, days);
  const date = (d) => formatDate(d, locale, { day: "numeric", month: "short", year: "numeric" });
  const harvest = parseISODate(iso);
  harvest.setDate(harvest.getDate() + STAGE_END_DAYS[crop][3]);
  const facts = [
    ["Sowing date", date(parseISODate(iso))],
    ["Days since sowing", days.toLocaleString(locale)],
    ["Expected harvest", t("Around {date}", { date: date(harvest) })],
  ];

  return (
    <Panel
      icon="sprout"
      title={t("Growth stage")}
      badge={<DataBadge kind="estimate" />}
      // The Crop Growth page follows one crop: link only when it is this one.
      action={growth?.crop === crop && (
        <button type="button" className="link" onClick={() => onNavigate("growth")}>{t("View Details")} <Icon name="arrow" /></button>
      )}
    >
      <p className="growth-name"><b>{stage.index < 4 ? pick(STAGE_NAMES[stage.index], lang) : t("Harvest time or later")}</b></p>
      <div className="track progress" role="progressbar" aria-label={t("Growth stage")}
        aria-valuenow={stage.percent} aria-valuemin="0" aria-valuemax="100">
        <i style={{ width: `${stage.percent}%` }} />
      </div>
      <dl className="facts">
        {facts.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className="muted small-note">
        {t("Stage lengths are typical values and change with variety, season and water. Check your crop in the field.")}
      </p>
    </Panel>
  );
}

export default GrowthNow;
