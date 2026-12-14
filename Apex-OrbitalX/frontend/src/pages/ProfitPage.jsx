import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import Panel from "../components/ui/Panel";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { formatINR } from "../lib/format";
import { PROFIT_FIELDS, computeProfit, parseProfit } from "../lib/profit";
import PageHeader from "./PageHeader";

const EMPTY = Object.fromEntries(PROFIT_FIELDS.map((f) => [f.id, ""]));

// Original Profit Calculator. Pure arithmetic on the farmer's own numbers,
// so the result is an ESTIMATE. No market prices are filled in: live mandi
// prices arrive in Phase 6 (Agmarknet).
function ProfitPage() {
  const { t } = useLanguage();
  const [saved, setSaved] = useFarmerStorage("profit", null);
  const [raw, setRaw] = useState(saved || EMPTY);
  const [checked, setChecked] = useState(saved);
  const [submitted, setSubmitted] = useState(false);

  const { errors, ready } = parseProfit(raw);
  const parsed = checked ? parseProfit(checked) : null;
  const r = parsed?.ready ? computeProfit(parsed.values) : null;

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!ready) return;
    setChecked(raw);
    setSaved(raw);
  };
  const onClear = () => {
    setRaw(EMPTY);
    setChecked(null);
    setSubmitted(false);
    setSaved(null);
  };
  const card = (label, value, tone) => (
    <div className="card result-card" key={label}>
      <b className={tone}>{value}</b>
      <div>{label}</div>
    </div>
  );

  return (
    <>
      <PageHeader title={t("Profit Calculator")} subtitle={t("How much profit can I expect?")} />
      <div className="work">
        <form className="panel" onSubmit={onSubmit} noValidate>
          <div className="ph">
            <h3 className="s">{t("Your costs and expected harvest")}</h3>
            <DataBadge kind="input" />
          </div>
          <div className="g2 form-grid">
            {PROFIT_FIELDS.map((f) => (
              <div className="field" key={f.id}>
                <label htmlFor={`pf_${f.id}`}>
                  {t(f.label)} <small className="muted">{t(f.unit)}{f.required ? " *" : ""}</small>
                </label>
                <input
                  id={`pf_${f.id}`} type="number" inputMode="decimal" min="0" step="any"
                  value={raw[f.id]} aria-invalid={submitted && !!errors[f.id]}
                  onChange={(e) => setRaw({ ...raw, [f.id]: e.target.value })}
                />
                {submitted && errors[f.id] && (
                  <small className="form-error">
                    {errors[f.id] === "required" ? t("Required.") : f.id === "area" ? t("Enter an area above 0.") : t("Enter a number of 0 or more.")}
                  </small>
                )}
              </div>
            ))}
          </div>
          <p className="muted small-note">{t("* Required. Empty cost boxes count as ₹0. Saved only in this browser on this device.")}</p>
          <div className="form-actions">
            <button type="submit" className="btn">{t("Calculate")}</button>
            <button type="button" className="btn ghost" onClick={onClear}>{t("Clear")}</button>
          </div>
        </form>

        {r && (
          <Panel icon="coins" title={t("Result")} badge={<DataBadge kind="estimate" />}>
            <div className="g2 result-grid">
              {card(t("Total investment"), formatINR(r.cost))}
              {card(t("Expected revenue"), formatINR(r.revenue))}
              {card(r.profit >= 0 ? t("Estimated profit") : t("Estimated loss"), formatINR(Math.abs(r.profit)), r.profit >= 0 ? "good" : "crit")}
              {card(t("Cost per acre"), formatINR(r.costPerAcre))}
              {r.breakEven != null && card(t("Break-even price per quintal"), formatINR(r.breakEven))}
            </div>
            <p className="muted small-note">
              {t("Break-even price = the lowest selling price that covers your costs. The result is only as good as the numbers you enter; actual prices and yields can differ.")}
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}

export default ProfitPage;
