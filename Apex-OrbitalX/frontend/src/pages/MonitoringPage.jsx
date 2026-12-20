import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import NotConnected from "../components/ui/NotConnected";
import Panel from "../components/ui/Panel";
import HazardRiskPanel from "../components/widgets/HazardRiskPanel";
import { CROPS, pick } from "../data/crops";
import { STAGE_NAMES, stageAt } from "../data/growthStages";
import { LOG_KEY, SIGNS } from "../features/monitor/notes";
import { useAllFields } from "../hooks/useAllFields";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { MOISTURE, OBSERVATIONS_KEY, RECENT_DAYS, conditionOf, listOf } from "../lib/fields";
import { formatDate, parseISODate } from "../lib/format";
import { entriesOf } from "../lib/log";
import { SOWING_KEY, dateError, daysSince, sowingDateOf } from "../lib/sowing";
import PageHeader from "./PageHeader";

// state -> [English label, pill colour]
const CONDITION = {
  healthy: ["Looks healthy", "Good"],
  check: ["Needs a look", "Fair"],
  none: ["No recent note", "Medium"],
};
const SHOWN = 12;
const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;

// All fields on one page, from the farmer's own records: growth stage, newest
// note and soil wetness. Satellite readings are said to be missing, not guessed.
function MonitoringPage({ onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const [now] = useState(() => Date.now());
  const { fields } = useAllFields();
  const [savedGround] = useFarmerStorage(OBSERVATIONS_KEY, null);
  const [fieldId, setFieldId] = useState("all");
  const ground = listOf(savedGround);

  const cropName = (id) => pick(CROPS.find((c) => c.id === id).names, lang);
  const day = (iso) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "short", year: "numeric" });
  const signsText = (signs) => SIGNS.filter(([id]) => signs.includes(id)).map(([, label]) => t(label)).join(", ");
  const wetness = (id) => t(MOISTURE.find(([m]) => m === id)?.[1] ?? "");
  const stageOf = ({ crop, saved }) => {
    const date = sowingDateOf(crop, saved("growth"), saved(SOWING_KEY));
    if (dateError(crop, date, now)) return t("No sowing date");
    const { index } = stageAt(crop, daysSince(date, now));
    return index < 4 ? pick(STAGE_NAMES[index], lang) : t("Harvest time or later");
  };

  const rows = fields.map((field) => ({
    field,
    condition: conditionOf(field.crop ? entriesOf(field.saved(LOG_KEY), field.crop) : [], now),
    wet: ground.filter((g) => g.fieldId === field.id && g.moisture).sort(newestFirst)[0],
  }));

  // One history of ground notes and crop notes. Fields from the old form have no
  // crop notes of their own: they share those of the first field.
  const chosen = fields.find((f) => String(f.id) === fieldId);
  const history = [
    ...ground.filter((g) => !chosen || g.fieldId === chosen.id).map((g) => ({
      key: `g${g.id}`, id: g.id, date: g.date,
      who: fields.find((f) => f.id === g.fieldId)?.name,
      text: [wetness(g.moisture), g.note, g.photo && t("Photo")].filter(Boolean).join(" · "),
    })),
    ...fields.filter((f) => (chosen ? f === chosen : !f.old)).flatMap((f) => listOf(f.saved(LOG_KEY))
      .filter((n) => !f.old || n.crop === f.crop)
      .map((n) => ({
        key: `${f.id}n${n.id}`, id: n.id, date: n.date,
        who: f.old ? cropName(n.crop) : `${f.name} · ${cropName(n.crop)}`,
        text: [signsText(n.signs), n.note].filter(Boolean).join(" · "),
      }))),
  ].sort(newestFirst);

  return (
    <>
      <PageHeader title={t("Crop Monitoring")} subtitle={t("All your fields on one page")} />
      <div className="work">
        <Panel icon="sprout" title={t("My fields now")} badge={<DataBadge kind="input" />}>
              <ul className="crop-compare">
                {rows.map(({ field, condition, wet }) => {
                  const [label, tone] = CONDITION[condition.state];
                  return (
                    <li key={field.id} className="card">
                      <div className="field-head"><h4>{field.name}</h4><span className={`pill ${tone}`}>{t(label)}</span></div>
                      <dl className="facts">
                        <div><dt>{t("Crop")}</dt><dd>{field.crop ? cropName(field.crop) : "–"}</dd></div>
                        {field.crop && <div><dt>{t("Growth stage")}</dt><dd>{stageOf(field)}</dd></div>}
                        {condition.signs.length > 0 && (
                          <div><dt>{t("You saw")}</dt><dd>{signsText(condition.signs)} <small className="muted">{day(condition.date)}</small></dd></div>
                        )}
                        <div>
                          <dt>{t("Soil wetness")}</dt>
                          <dd>{wet ? <>{wetness(wet.moisture)} <small className="muted">{day(wet.date)}</small></> : t("No record")}</dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>
              <p className="muted small-note">
                {t("The status comes from your own crop notes of the last {n} days. It is not a diagnosis.", { n: RECENT_DAYS })}
              </p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => onNavigate("fields")}>{t("Open Field Notes")}</button>
            <button type="button" className="btn ghost" onClick={() => onNavigate("monitor")}>{t("Write a crop note")}</button>
          </div>
        </Panel>

        <div className="g2 g2-auto">
          <HazardRiskPanel onNavigate={onNavigate} />
          <NotConnected
            icon="sat"
            title={t("Satellite check of my fields")}
            about={t("The app does not receive satellite images yet, so it has no image dates or crop health for your fields.")}
          >
            <button type="button" className="btn ghost stage-action" onClick={() => onNavigate("satellite")}>{t("Open Satellite View")}</button>
          </NotConnected>
        </div>

        <Panel icon="clock" title={t("Monitoring history")}>
          {fields.length > 1 && (
            <label className="field history-filter">
              <span>{t("Field")}</span>
              <select value={chosen ? fieldId : "all"} onChange={(e) => setFieldId(e.target.value)}>
                <option value="all">{t("All fields")}</option>
                {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
          )}
          {history.length === 0 ? <p className="stage-text">{t("No notes yet.")}</p> : (
            <ul className="log">
              {history.slice(0, SHOWN).map((h) => (
                <li key={h.key} className="card"><div><b>{[day(h.date), h.who].filter(Boolean).join(" · ")}</b><p>{h.text}</p></div></li>
              ))}
            </ul>
          )}
          {history.length > SHOWN && <p className="muted small-note">{t("Showing the newest {n} notes.", { n: SHOWN })}</p>}
        </Panel>
      </div>
    </>
  );
}

export default MonitoringPage;
