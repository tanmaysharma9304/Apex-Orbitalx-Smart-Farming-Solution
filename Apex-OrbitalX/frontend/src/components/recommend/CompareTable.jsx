import { CROPS, pick } from "../../data/crops";
import { useLanguage } from "../../i18n/LanguageContext";
import { needsOf } from "../../lib/cropNeeds";
import { formatINR } from "../../lib/format";
import { CHECK_LABELS, monthsText } from "../../lib/suitability";
import { LevelPill, StateMark } from "./Marks";

// All crops side by side, check by check.
function CompareTable({ results, acres }) {
  const { t, lang } = useLanguage();
  const needs = results.map((r) => ({ crop: r.crop, ...needsOf(r.crop, acres) }));
  const kg = (n) => t("{n} kg", { n: n.toLocaleString("en-IN") });
  return (
    <div className="compare-scroll" tabIndex={0} role="region" aria-label={t("Compare the crops")}>
      <table className="compare">
        <thead>
          <tr>
            <th scope="col">{t("What we compare")}</th>
            {results.map((r) => <th scope="col" key={r.crop}>{pick(CROPS.find((c) => c.id === r.crop).names, lang)}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr><th scope="row">{t("Suitability")}</th>{results.map((r) => <td key={r.crop}><LevelPill level={r.level} short /></td>)}</tr>
          <tr><th scope="row">{t("Crop time")}</th>{results.map((r) => <td key={r.crop}>{monthsText(r.months, t)}</td>)}</tr>
          <tr><th scope="row">{t("Seed needed")}</th>{needs.map((n) => <td key={n.crop}>{kg(n.seed.high)}</td>)}</tr>
          <tr><th scope="row">{t("Fertilizer needed")}</th>{needs.map((n) => <td key={n.crop}>{kg(n.fertilizer)}</td>)}</tr>
          <tr><th scope="row">{t("Money needed (2021-22)")}</th>{needs.map((n) => <td key={n.crop}>{formatINR(n.money)}</td>)}</tr>
          {Object.entries(CHECK_LABELS).map(([id, label]) => (
            <tr key={id}>
              <th scope="row">{t(label)}</th>
              {results.map((r) => <td key={r.crop}><StateMark state={r.checks.find((c) => c.id === id)?.state ?? "unknown"} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default CompareTable;
