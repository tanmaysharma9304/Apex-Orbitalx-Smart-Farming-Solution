import DataBadge from "../../components/ui/DataBadge";
import Panel from "../../components/ui/Panel";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatINR } from "../../lib/format";
import { computeProfit, parseProfit } from "../../lib/profit";

// Says plainly that there are no market prices, and shows the farmer's own
// break-even price from the Profit Calculator. That page is not tied to a crop
// and always uses quintals, so the panel says both.
function PriceCheck({ onNavigate }) {
  const { t } = useLanguage();
  const [saved] = useFarmerStorage("profit", null);
  const parsed = saved ? parseProfit(saved) : null;
  const breakEven = parsed?.ready ? computeProfit(parsed.values).breakEven : null;

  return (
    <div className="g2 g2-auto">
      <Panel icon="chart" title={t("Market price")}>
        <p className="stage-text"><b>{t("Market prices are not connected yet, so none are shown.")}</b></p>
        <p className="stage-text">{t("Ask your nearest APMC market, or look at the government price website.")}</p>
        <p className="small-note"><a href="https://agmarknet.gov.in/" target="_blank" rel="noopener noreferrer">Agmarknet (agmarknet.gov.in)</a></p>
      </Panel>
      <Panel icon="coins" title={t("The price that covers your costs")} badge={breakEven != null && <DataBadge kind="estimate" />}>
        {breakEven != null ? (
          <>
            <p className="growth-name"><b>{formatINR(breakEven)}</b> {t("per quintal")}</p>
            <p className="muted small-note">
              {t("From the last numbers you saved in the Profit Calculator. Check that they were for this crop.")}
            </p>
          </>
        ) : (
          <p className="stage-text">{t("Enter your costs and harvest to see the lowest price that covers them.")}</p>
        )}
        <button type="button" className={`btn stage-action${breakEven != null ? " ghost" : ""}`} onClick={() => onNavigate("profit")}>
          {t("Open Profit Calculator")}
        </button>
      </Panel>
    </div>
  );
}

export default PriceCheck;
