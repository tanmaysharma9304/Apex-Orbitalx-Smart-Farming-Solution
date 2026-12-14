import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import Panel from "../components/ui/Panel";
import { CROPS, pick } from "../data/crops";
import { STAGE_END_DAYS, STAGE_NAMES, STAGE_TIPS, stageAt } from "../data/growthStages";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { formatDate } from "../lib/format";
import PageHeader from "./PageHeader";

const DAY_MS = 864e5;
const GROWTH_CROPS = CROPS.filter((c) => STAGE_END_DAYS[c.id]);
// Local (IST) calendar date as YYYY-MM-DD, for the date picker limit.
const toISO = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Original Crop Growth page: pick a crop and sowing date -> stage and timeline.
// Stage lengths are TYPICAL values (GENERAL GUIDANCE), not observations of the
// field. The crop and date are the farmer's input, saved on this device.
function CropGrowthPage() {
  const { t, lang, locale } = useLanguage();
  const [saved, setSaved] = useFarmerStorage("growth", null);
  const [now] = useState(() => Date.now());
  const [crop, setCrop] = useState(saved?.crop || GROWTH_CROPS[0].id);
  const [date, setDate] = useState(saved?.date || "");

  const sown = date ? new Date(`${date}T00:00:00`).getTime() : NaN;
  const days = Number.isNaN(sown) ? null : Math.floor((now - sown) / DAY_MS);
  const ends = STAGE_END_DAYS[crop];
  const tooOld = days != null && days > ends[3] + 365;
  const error = date === "" ? null
    : days == null ? t("Enter a valid date.")
    : days < 0 ? t("The sowing date cannot be in the future.")
    : tooOld ? t("That date is more than a year past harvest. Check the year.")
    : null;
  const stage = !error && days != null ? stageAt(crop, days) : null;
  const at = (d) => formatDate(new Date(sown + d * DAY_MS), locale, { day: "numeric", month: "short", year: "numeric" });

  const update = (nextCrop, nextDate) => {
    setCrop(nextCrop);
    setDate(nextDate);
    // Save only a usable date (not empty, not in the future).
    const ms = nextDate ? new Date(`${nextDate}T00:00:00`).getTime() : NaN;
    setSaved(!Number.isNaN(ms) && ms <= now ? { crop: nextCrop, date: nextDate } : null);
  };

  return (
    <>
      <PageHeader title={t("Crop Growth")} subtitle={t("Track your crop from sowing to harvest")} />
      <div className="work">
        <section className="panel">
          <div className="g2 g2-auto">
            <div className="field">
              <label htmlFor="gcrop">{t("Crop")}</label>
              <select id="gcrop" value={crop} onChange={(e) => update(e.target.value, date)}>
                {GROWTH_CROPS.map((c) => <option key={c.id} value={c.id}>{pick(c.names, lang)}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="gdate">{t("Sowing date")}</label>
              <input id="gdate" type="date" max={toISO(now)} value={date} aria-invalid={!!error} aria-describedby="gdate-msg"
                onChange={(e) => update(crop, e.target.value)} />
            </div>
          </div>
          <p id="gdate-msg" className={error ? "form-error" : "muted small-note"} role={error ? "alert" : undefined}>
            {error || t("Saved only in this browser on this device.")}
          </p>
        </section>

        <Panel icon="sprout" title={t("Growth stage")} badge={<DataBadge kind={stage ? "estimate" : "guidance"} />}>
          {!stage && <p className="muted" style={{ margin: 0 }}>{t("Pick your crop and sowing date to see its stage and timeline.")}</p>}
          {stage && (
            <>
              <div className="card" style={{ padding: 14 }}>
                <b style={{ fontSize: 18 }}>
                  {stage.index < 4 ? pick(STAGE_NAMES[stage.index], lang) : t("Harvest time or later")}
                </b>{" "}
                · {t("{days} days after sowing", { days })}
                <div className="track progress" role="progressbar" aria-valuenow={stage.percent} aria-valuemin="0" aria-valuemax="100">
                  <i style={{ width: `${stage.percent}%` }} />
                </div>
                <p style={{ margin: 0 }}>{pick(STAGE_TIPS[Math.min(stage.index, 3)], lang)}</p>
                <p className="muted small-note">{t("Expected harvest around {date} (typical duration).", { date: at(ends[3]) })}</p>
              </div>
              <h4 style={{ margin: "14px 0 6px" }}>{t("Timeline")}</h4>
              {STAGE_NAMES.map((name, i) => (
                <div key={name[0]} className={`card stage${stage.index === i ? " current" : ""}`}>
                  <b>{i + 1}. {pick(name, lang)}</b>{" "}
                  <span className="muted">· {at(i ? ends[i - 1] : 0)} → {at(ends[i])}</span>
                  <p className="muted small-note">{pick(STAGE_TIPS[i], lang)}</p>
                </div>
              ))}
            </>
          )}
          <p className="muted small-note">{t("Stage lengths are typical values and change with variety, season and water. Check your crop in the field.")}</p>
        </Panel>
      </div>
    </>
  );
}

export default CropGrowthPage;
