import { useState } from "react";
import AreaSoilPanel from "../components/soil/AreaSoilPanel";
import FarmResourcesForm from "../components/soil/FarmResourcesForm";
import DataBadge from "../components/ui/DataBadge";
import Panel from "../components/ui/Panel";
import { CROPS, pick } from "../data/crops";
import { SOIL_FIXES, SOIL_LEVELS } from "../data/soilGuide";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { SOIL_FIELDS, parseSoil, rateSoil } from "../lib/soil";
import PageHeader from "./PageHeader";

const EMPTY = { ph: "", n: "", p: "", k: "", oc: "" };
const OVERALL = { Good: ["Good", "Good"], Fair: ["Needs care", "Fair"], Poor: ["Poor", "Poor"] };

// Soil and farm resources. The app shows the usual soil of the area and asks
// only what a farmer knows. The original soil test form is kept but optional:
// it starts EMPTY, and only the farmer's own Soil Health Card / lab values are
// rated, against the common Soil Health Card ranges.
function SoilHealthPage() {
  const { t, lang } = useLanguage();
  const [saved, setSaved] = useFarmerStorage("soil", null);
  const [raw, setRaw] = useState(saved || EMPTY);
  const [checked, setChecked] = useState(saved);
  const [submitted, setSubmitted] = useState(false);
  const [startOpen] = useState(!!saved); // later the farmer opens and closes it

  const { errors, values } = parseSoil(raw);
  const empty = Object.keys(values).length === 0 && Object.keys(errors).length === 0;
  const result = checked ? rateSoil(parseSoil(checked).values) : null;
  const cropName = (id) => pick(CROPS.find((c) => c.id === id)?.names || [id], lang);

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (empty || Object.keys(errors).length) return;
    setChecked(raw);
    setSaved(raw);
  };
  const onClear = () => {
    setRaw(EMPTY);
    setChecked(null);
    setSubmitted(false);
    setSaved(null);
  };

  return (
    <>
      <PageHeader title={t("Soil Health")} subtitle={t("See the usual soil here and tell us what you have")} />
      <div className="work">
        <AreaSoilPanel testedPh={result?.ph?.value} />
        <FarmResourcesForm />

        <details className="panel soil-card" open={startOpen}>
          <summary>{t("I have a Soil Health Card")}</summary>
          <p className="muted small-note">{t("Optional. If you have had your soil tested, enter the values here.")}</p>
          <form onSubmit={onSubmit} noValidate>
            <div className="ph">
              <h3 className="s">{t("Your soil test values")}</h3>
              <DataBadge kind="input" />
            </div>
            <div className="g2 form-grid">
              {SOIL_FIELDS.map((f) => (
                <div className="field" key={f.id}>
                  <label htmlFor={`so_${f.id}`}>{t(f.label)} {f.unit && <small className="muted">{f.unit}</small>}</label>
                  <input
                    id={`so_${f.id}`} type="number" inputMode="decimal" step="any" min={f.min} max={f.max}
                    value={raw[f.id]} aria-invalid={submitted && !!errors[f.id]}
                    onChange={(e) => setRaw({ ...raw, [f.id]: e.target.value })}
                  />
                  {submitted && errors[f.id] && (
                    <small className="form-error">{t("Enter a number from {min} to {max}.", errors[f.id])}</small>
                  )}
                </div>
              ))}
            </div>
            {submitted && empty && <p className="form-error" role="alert">{t("Enter at least one value from your Soil Health Card.")}</p>}
            <p className="muted small-note">{t("Enter values from your Soil Health Card or a lab test. Leave a box empty if you don't have that value. Saved only in this browser on this device.")}</p>
            <div className="form-actions">
              <button type="submit" className="btn">{t("Check")}</button>
              <button type="button" className="btn ghost" onClick={onClear}>{t("Clear")}</button>
            </div>
          </form>

          {result && (
            <Panel
              icon="layers"
              title={t("Result")}
              badge={<span className={`pill ${OVERALL[result.overall][1]}`}>{t(OVERALL[result.overall][0])}</span>}
            >
              {result.ph && <p style={{ margin: "0 0 6px" }}>pH <b>{result.ph.value}</b>: {t(result.ph.label)}</p>}
              {result.nutrients.map((r) => (
                <p key={r.id} style={{ margin: "4px 0" }}>
                  {t(SOIL_FIELDS.find((f) => f.id === r.id).label)} <b>{r.value} {r.unit}</b> ·{" "}
                  <span className={`pill ${["Poor", "Fair", "Good"][r.level]}`}>{pick(SOIL_LEVELS[r.level], lang)}</span>
                </p>
              ))}
              <h4 style={{ margin: "12px 0 4px" }}>{t("How to improve")}</h4>
              {result.fixes.length ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {result.fixes.map((f) => <li key={f}>{pick(SOIL_FIXES[f], lang)}</li>)}
                </ul>
              ) : (
                <p style={{ margin: 0 }}>{t("No low values found. Keep adding compost each year.")}</p>
              )}
              {result.ph && (
                <>
                  <h4 style={{ margin: "12px 0 4px" }}>{t("Crops that usually suit this pH")}</h4>
                  <p style={{ margin: 0 }}>
                    {result.ph.crops.length ? result.ph.crops.map(cropName).join(", ") : t("Fix the soil first, then choose a crop with expert advice.")}
                  </p>
                </>
              )}
              <p className="muted small-note">
                <DataBadge kind="guidance" />{" "}
                {t("Ratings follow common Soil Health Card ranges. Confirm with a lab soil test and your agriculture office.")}{" "}
                <a href="https://soilhealth.dac.gov.in/" target="_blank" rel="noopener noreferrer">soilhealth.dac.gov.in</a>
              </p>
            </Panel>
          )}
        </details>
      </div>
    </>
  );
}

export default SoilHealthPage;
