import { useEffect, useRef, useState } from "react";
import { JOURNEY_CROPS } from "../../config/lifecycle";
import { useFarm } from "../../context/FarmContext";
import { useFields } from "../../context/FieldsContext";
import { useForecast } from "../../context/ForecastContext";
import { CROPS, pick } from "../../data/crops";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { dailyPlan } from "../../lib/advisory";
import { parseFarm } from "../../lib/farm";
import { MAX_FIELDS, fieldName } from "../../lib/farmFields";
import { toISODate } from "../../lib/format";
import { SOWING_KEY, dateError, sowingDateOf } from "../../lib/sowing";
import CropArt from "../recommend/CropArt";
import Icon from "../ui/Icon";

// Switch between the farmer's fields. Hidden while there is only one,
// except on My Farm (canAdd), where more fields can be added.
function FieldBar({ canAdd, onNavigate }) {
  const { t } = useLanguage();
  const { farm } = useFarm();
  const { fields, active, select, add, barFocusRef } = useFields();
  const bar = useRef(null);
  useEffect(() => {
    if (barFocusRef.current) bar.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    barFocusRef.current = false;
  }, [barFocusRef]);

  const more = canAdd && farm && fields.length < MAX_FIELDS;
  if (fields.length < 2 && !more) return null;
  return (
    <div className="field-bar" ref={bar} role="group" aria-label={t("Your fields")}>
      {fields.map((f) => <FieldChip key={f.id} field={f} on={f.id === active} onPick={() => f.id !== active && select(f.id)} />)}
      {more && (
        <button type="button" className="field-add" onClick={() => { add(); onNavigate("farm"); }}>
          <span aria-hidden="true">+</span>
          <span><b>{t("Add a field")}</b><small>{t("You can have up to {n} fields.", { n: MAX_FIELDS })}</small></span>
        </button>
      )}
    </div>
  );
}

function FieldChip({ field, on, onPick }) {
  const { t, lang } = useLanguage();
  const [now] = useState(() => Date.now());
  const { data } = useForecast();
  const [farm] = useFarmerStorage("farm", null, field.id);
  const [journey] = useFarmerStorage("journey", null, field.id);
  const [growth] = useFarmerStorage("growth", null, field.id);
  const [sowing] = useFarmerStorage(SOWING_KEY, null, field.id);
  const [done] = useFarmerStorage("doneToday", null, field.id);
  const crop = JOURNEY_CROPS.includes(journey?.crop) ? journey.crop : null;
  const date = crop && sowingDateOf(crop, growth, sowing);
  const plan = crop && !dateError(crop, date, now) ? dailyPlan(crop, date, now, data) : null;
  const ticked = done?.crop === crop && done.day === toISODate(now) ? done.ids : [];
  const left = plan?.today.filter((item) => !ticked.includes(item.id)).length;

  return (
    <button type="button" aria-pressed={on} onClick={onPick}>
      {crop ? <CropArt crop={crop} /> : <Icon name="pin" />}
      <span>
        <b>{fieldName(field, t)}</b>
        <small>
          {crop ? [pick(CROPS.find((c) => c.id === crop).names, lang), plan ? t("Day {n}", { n: plan.days }) : t("Not sown yet")].join(" · ")
            : parseFarm(farm).farm ? t("Choose a crop") : t("Not set up yet")}
        </small>
        {plan && <small className={left ? "jobs" : "jobs none"}>{left ? t("Jobs left today: {n}", { n: left }) : t("Today's work is done")}</small>}
      </span>
    </button>
  );
}

export default FieldBar;
