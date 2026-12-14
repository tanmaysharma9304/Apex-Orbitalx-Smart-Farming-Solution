import { useState } from "react";
import { cropName, sowingWindows } from "../../data/cropCalendar";
import { useLanguage } from "../../i18n/LanguageContext";
import { monthName } from "../../lib/format";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import Panel from "../ui/Panel";

// Takes the place of the original "Agriculture Prediction" card, whose
// suitability and yield numbers were typed-in placeholders. Real per-field
// suitability and yield estimates are Phase 5. This card shows only the
// general sowing calendar for the current and next month.
function SowingCalendarPanel({ onNavigate }) {
  // Read the date once per mount (keeps render pure).
  const [month] = useState(() => new Date().getMonth() + 1);
  const { t, lang, locale } = useLanguage();
  const { now, soon, next } = sowingWindows(month);
  const months = (crop) => crop.months.map((m) => monthName(m, locale)).join(", ");
  const rows = [
    ...now.map((c) => ({ crop: c, pill: "Good", label: t("Sow now") })),
    ...soon.map((c) => ({ crop: c, pill: "Fair", label: t("Opens in {month}", { month: monthName(next, locale) }) })),
  ].slice(0, 5);

  return (
    <Panel
      icon="cal"
      className="sow"
      title={t("Sowing Window")}
      badge={<DataBadge kind="guidance" />}
      action={
        <button type="button" className="link" onClick={() => onNavigate("crops")}>
          {t("View Details")} <Icon name="arrow" />
        </button>
      }
    >
      <div className="card">
        {rows.length === 0 && <p className="muted widget-msg">{t("No common sowing window this month or next.")}</p>}
        {rows.map(({ crop, pill, label }) => (
          <div className="row" key={crop.id}>
            <Icon name="sprout" />
            <div className="t">
              <b>{cropName(crop, lang)}</b>
              <span>{t("Usual sowing months")}: {months(crop)}</span>
            </div>
            <span className={`pill ${pill}`}>{label}</span>
          </div>
        ))}
      </div>
      <p className="muted small-note">
        {t("General calendar, not a recommendation for your field. Confirm with your Raitha Samparka Kendra.")}{" "}
        {t("Crop suitability and yield estimates arrive in Phase 5.")}
      </p>
    </Panel>
  );
}

export default SowingCalendarPanel;
