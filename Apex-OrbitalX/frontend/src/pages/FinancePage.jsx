import { useState } from "react";
import Checklist from "../components/lifecycle/Checklist";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import { LinkList } from "../components/ui/NotConnected";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { CREDIT_OPTIONS, LOAN_QUESTIONS, MONEY_HELP } from "../data/finance";
import { useFarm } from "../context/FarmContext";
import { useJourney } from "../context/JourneyContext";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { needsOf } from "../lib/cropNeeds";
import { RESOURCES_KEY, parseResources } from "../lib/farmResources";
import { formatINR } from "../lib/format";
import { LOAN_FIELDS, REPAY, loanCost, parseLoan } from "../lib/loan";
import { computeProfit, parseProfit } from "../lib/profit";
import PageHeader from "./PageHeader";

// Farm credit information and plain loan arithmetic. Nothing here talks to a
// bank, and no interest rate or loan limit is suggested.
function FinancePage({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <>
      <PageHeader title={t("Banking and Finance")} subtitle={t("Understand a loan before you take it")} />
      <div className="work">
        <section className="panel notice-panel">
          <span className="pill Fair">{t("Information only")}</span>
          <p>
            <b>{t("This app is not connected to any bank.")}</b>{" "}
            {t("It cannot apply for a loan, see your account or move money. Never share your OTP, PIN or password with anyone.")}
          </p>
        </section>

        <LoanCalculator />
        <BudgetPanel onNavigate={onNavigate} />

        <Panel icon="bank" title={t("Kinds of help")} badge={<DataBadge kind="guidance" />}>
          <ul className="crop-compare">
            {CREDIT_OPTIONS.map((o) => (
              <li key={o.id} className="card">
                <h4>{t(o.name)}</h4>
                <p className="stage-text">{t(o.about)}</p>
                <p className="stage-text"><b>{t("Where:")}</b> {t(o.where)}</p>
                <a className="link" href={o.href} target="_blank" rel="noopener noreferrer">{t("Official website")} <Icon name="arrow" /></a>
              </li>
            ))}
          </ul>
          <p className="muted small-note">{t("Rates, limits and rules change. The bank decides.")}</p>
        </Panel>

        <div className="g2 g2-auto">
          <Checklist title={t("Ask before you sign")} storageKey="loanQuestions" crop="all" items={LOAN_QUESTIONS}
            note={t("Do not sign a blank paper or one you cannot read.")} />
          <div>
            <Panel icon="alert" title={t("Fraud or an illegal lender?")}>
              <LinkList links={MONEY_HELP} />
            </Panel>
            <Panel icon="check" title={t("What you can use now")} className="next-panel">
              <PageLinks ids={["schemes", "profit", "market"]} onNavigate={onNavigate} />
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

const EMPTY = { amount: "", rate: "", months: "", repay: "end" };

function LoanCalculator() {
  const { t } = useLanguage();
  const [saved, setSaved] = useFarmerStorage("loan", null);
  const [raw, setRaw] = useState({ ...EMPTY, ...saved });
  const [submitted, setSubmitted] = useState(false);
  const { errors } = parseLoan(raw);
  const done = saved && parseLoan(saved);
  const result = done?.ready ? loanCost(done.values, saved.repay) : null;

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const first = Object.keys(errors)[0];
    if (first) e.currentTarget.elements[`ln_${first}`].focus();
    else setSaved(raw);
  };
  const onClear = () => {
    setRaw(EMPTY);
    setSaved(null);
    setSubmitted(false);
  };
  const card = (label, value) => <div className="card result-card"><b>{value}</b><div>{label}</div></div>;

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <div className="ph"><h3 className="s"><Icon name="coins" />{t("What will a loan cost?")}</h3><DataBadge kind="input" /></div>
      <p className="stage-text">{t("Use the numbers your bank gives you.")}</p>
      <div className="g2 form-grid">
        {LOAN_FIELDS.map((f) => {
          const bad = submitted && errors[f.id];
          return (
            <div className="field" key={f.id}>
              <label htmlFor={`ln_${f.id}`}>{t(f.label)} <small className="muted">{t(f.unit)} *</small></label>
              <input id={`ln_${f.id}`} type="number" inputMode="decimal" min="0" step="any" required value={raw[f.id]}
                aria-invalid={!!bad} aria-describedby={bad ? `ln_${f.id}_error` : undefined}
                onChange={(e) => setRaw({ ...raw, [f.id]: e.target.value })} />
              {bad && (
                <small className="form-error" id={`ln_${f.id}_error`}>
                  {f.whole ? t("Enter whole months, up to {max}.", { max: f.max })
                    : t(f.zero ? "Enter a number from 0 to {max}." : "Enter a number above 0, up to {max}.", { max: f.max.toLocaleString("en-IN") })}
                </small>
              )}
            </div>
          );
        })}
        <div className="field">
          <label htmlFor="ln_repay">{t("How will you repay?")}</label>
          <select id="ln_repay" value={raw.repay} onChange={(e) => setRaw({ ...raw, repay: e.target.value })}>
            {REPAY.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
          </select>
        </div>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn">{t("Calculate")}</button>
        <button type="button" className="btn ghost" onClick={onClear}>{t("Clear")}</button>
      </div>
      <div role="status">
        {result && (
          <>
            <h4 className="soon-h">{t("Result")}</h4>
            <div className="g2 result-grid">
              {card(saved.repay === "monthly" ? t("Each month") : t("One payment at the end"), formatINR(result.payment))}
              {card(t("Interest"), formatINR(result.interest))}
              {card(t("Total to repay"), formatINR(result.total))}
            </div>
            <p className="muted small-note">
              {t("For {amount} at {rate}% per year for {months} months. Fees, insurance and subsidies are not included, and the bank may count interest differently.", {
                amount: formatINR(done.values.amount), rate: done.values.rate, months: done.values.months,
              })}
            </p>
          </>
        )}
      </div>
    </form>
  );
}

// The budget from Farm Resources next to the costs from the Profit Calculator.
function BudgetPanel({ onNavigate }) {
  const { t } = useLanguage();
  const [resources] = useFarmerStorage(RESOURCES_KEY, null);
  const [profit] = useFarmerStorage("profit", null);
  const budget = parseResources(resources).values.budget ?? null;
  const plan = parseProfit(profit);
  const cost = profit && plan.ready ? computeProfit(plan.values).cost : null;
  const { farm } = useFarm();
  const { crop } = useJourney();
  const usual = farm && crop ? needsOf(crop, farm.acres).money : null;
  const left = budget != null && cost != null ? budget - cost : null;

  return (
    <Panel icon="doc" title={t("My season budget")} badge={<DataBadge kind="input" />}>
      <dl className="facts">
        <div><dt>{t("Budget for this season")}</dt><dd>{budget == null ? t("No record") : formatINR(budget)}</dd></div>
        <div><dt>{t("Planned costs")}</dt><dd>{cost == null ? t("No record") : formatINR(cost)}</dd></div>
        {usual != null && <div><dt>{t("Usual cost of your crop in Karnataka, 2021-22")}</dt><dd>{formatINR(usual)}</dd></div>}
        {left != null && <div><dt>{left >= 0 ? t("Left over") : t("Short by")}</dt><dd>{formatINR(Math.abs(left))}</dd></div>}
      </dl>
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={() => onNavigate("soil")}>{t("Enter my budget")}</button>
        <button type="button" className="btn ghost" onClick={() => onNavigate("profit")}>{t("Enter my costs")}</button>
      </div>
    </Panel>
  );
}

export default FinancePage;
