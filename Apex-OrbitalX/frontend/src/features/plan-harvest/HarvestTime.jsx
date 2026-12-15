import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { pick } from "../../data/crops";
import { HANDBOOK } from "../../data/handbook";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, parseISODate } from "../../lib/format";
import { cropDays } from "./harvest";

// The usual harvest time, counted from the farmer's sowing date.
// `harvest` is null until there is a usable date.
function HarvestTime({ crop, harvest, sowingDate, transplanted, onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const [min, max] = cropDays(crop);
  const date = (iso) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "short", year: "numeric" });

  return (
    <Panel icon="cal" title={t("Usual harvest time")} badge={<DataBadge kind={harvest ? "estimate" : "guidance"} />}>
      {harvest ? (
        <>
          <p className="growth-name"><b>{date(harvest.from)} – {date(harvest.to)}</b></p>
          <p className="stage-text">
            {harvest.phase === "before" && t("Starts in about {n} days.", { n: harvest.daysLeft.toLocaleString(locale) })}
            {harvest.phase === "now" && t("Your crop is in its usual harvest time now.")}
            {harvest.phase === "after" && t("The usual harvest time has passed.")}
          </p>
          <p className="muted small-note">
            {t("Counted as {min} to {max} days from your sowing date, {date}.", { min, max, date: date(sowingDate) })}{" "}
            {transplanted && t("If that is the day you transplanted, the harvest can come earlier.")}
          </p>
        </>
      ) : (
        <>
          <p className="stage-text">{t("Add your sowing date to see the usual harvest time.")}</p>
          <button type="button" className="btn stage-action" onClick={() => onNavigate("sow")}>{t("Add sowing date")}</button>
        </>
      )}
      <p className="stage-text">{t("Handbook")}: {pick(HANDBOOK[crop][3], lang)}</p>
      <p className="muted small-note">{t("The real date depends on variety, season and water. Look at the crop, not only the calendar.")}</p>
    </Panel>
  );
}

export default HarvestTime;
