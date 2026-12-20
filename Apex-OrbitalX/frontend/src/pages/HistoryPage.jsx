import DataBadge from "../components/ui/DataBadge";
import NotConnected from "../components/ui/NotConnected";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import RainHistoryPanel from "../components/widgets/RainHistoryPanel";
import YieldBaselinePanel from "../components/widgets/YieldBaselinePanel";
import { CROPS, pick } from "../data/crops";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { farmYears } from "../lib/farmYears";
import { listOf } from "../lib/fields";
import { formatINR } from "../lib/format";
import { HARVEST_KEY, SALES_KEY, unitsOf } from "../lib/stock";
import PageHeader from "./PageHeader";

// Recorded past data in one place: rain, crop yields and the farm's own years.
function HistoryPage({ onNavigate }) {
  const { t, lang, locale } = useLanguage();
  const [harvests] = useFarmerStorage(HARVEST_KEY, null);
  const [sales] = useFarmerStorage(SALES_KEY, null);
  const years = farmYears(listOf(harvests), listOf(sales));

  return (
    <>
      <PageHeader title={t("Past Records")} subtitle={t("Rain, crop yields and your own past seasons")} />
      <div className="work">
        <RainHistoryPanel />
        <YieldBaselinePanel />
        <div className="g2 g2-auto">
          <Panel icon="book" title={t("My farm by year")} badge={<DataBadge kind="input" />}>
            {years.length === 0 ? (
              <>
                <p className="stage-text">{t("Your harvests and sales will be added up here for each year.")}</p>
                <button type="button" className="btn stage-action" onClick={() => onNavigate("after-harvest")}>{t("Record a harvest")}</button>
              </>
            ) : (
              <ul className="log">
                {years.map((y) => {
                  const amount = (n) => `${n.toLocaleString(locale)} ${t(unitsOf(y.crop).amount)}`;
                  return (
                    <li key={`${y.year}${y.crop}`} className="card">
                      <div>
                        <b>{y.year} · {pick(CROPS.find((c) => c.id === y.crop).names, lang)}</b>
                        <p>{t("Harvested")}: {y.harvested == null ? t("No record") : amount(y.harvested)}</p>
                        <p>{t("Sold")}: {amount(y.sold)} · {formatINR(y.money)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="muted small-note">{t("Saved only in this browser on this device.")}</p>
          </Panel>
          <NotConnected
            icon="sat"
            title={t("Past satellite greenness")}
            about={t("A monthly greenness record for Sindhanur from 2015 to 2025 exists in the project files, but it is not shown yet.")}
            needs={t("Its source and area must be checked first. Several monsoon months are also missing or covered by clouds.")}
          />
        </div>
        <Panel icon="check" title={t("What you can use now")}>
          <PageLinks ids={["drought", "soil"]} onNavigate={onNavigate} />
        </Panel>
      </div>
    </>
  );
}

export default HistoryPage;
