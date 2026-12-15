import { useLanguage } from "../../i18n/LanguageContext";
import { formatINR } from "../../lib/format";
import { unitsOf } from "../../lib/stock";

// Harvested, sold and left for one crop, added up from the farmer's own records.
// `money` also shows what the sales brought in.
function StockFacts({ crop, stock, money = false }) {
  const { t, locale } = useLanguage();
  const units = unitsOf(crop);
  const amount = (n) => `${n.toLocaleString(locale)} ${t(units.amount)}`;
  const rows = [
    ["Harvested", stock.harvested == null ? t("No record") : amount(stock.harvested)],
    ["Sold", amount(stock.sold)],
    stock.left != null && stock.left >= 0 && ["Not sold yet", amount(stock.left)],
    money && ["Money from sales", formatINR(stock.money)],
    money && stock.averagePrice != null && [units.average, formatINR(stock.averagePrice)],
  ].filter(Boolean);

  return (
    <div className="stock-facts">
      <dl className="facts">
        {rows.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}
      </dl>
      {stock.left < 0 && <p className="stage-text"><b>{t("Your records show more sold than harvested. Check that both are complete.")}</b></p>}
      <p className="muted small-note">{t("Added up from all your records for this crop.")}</p>
    </div>
  );
}

export default StockFacts;
