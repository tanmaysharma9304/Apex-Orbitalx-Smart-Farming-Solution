import CropPicker from "../components/lifecycle/CropPicker";
import NeedsCrop from "../components/lifecycle/NeedsCrop";
import Records from "../components/lifecycle/Records";
import DataBadge from "../components/ui/DataBadge";
import NotConnected from "../components/ui/NotConnected";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import PriceNotesChart from "../components/widgets/PriceNotesChart";
import { useJourney } from "../context/JourneyContext";
import { COMMODITIES, PRICE_SITES } from "../data/market";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { formatINR } from "../lib/format";
import { entriesOf } from "../lib/log";
import { MAX_MARKET, PRICES_KEY, bestOffer, makePrice, netPrice } from "../lib/prices";
import { unitsOf } from "../lib/stock";
import PageHeader from "./PageHeader";

// Crop-wise market page. No market feed is connected, so the only prices on it
// are the ones the farmer was told and wrote down.
function MarketPage({ onNavigate }) {
  const { t } = useLanguage();
  const { crop } = useJourney();
  const [saved, setSaved] = useFarmerStorage(PRICES_KEY, null);
  const notes = crop ? entriesOf(saved, crop) : [];
  const best = bestOffer(notes);
  const unit = crop && t(unitsOf(crop).price);

  return (
    <>
      <PageHeader title={t("Mandi Prices")} subtitle={t("Compare buyers before you sell")} />
      <div className="work">
        <section className="panel stage-bar">
          <p>{t("Choose your crop to see how it is sold and to compare the prices you were told.")}</p>
          <CropPicker />
        </section>

        {!crop && <NeedsCrop />}
        <div className="g2 g2-auto">
          {crop && (
            <Panel icon="bag" title={t("How this crop is sold")} badge={<DataBadge kind="guidance" />}>
              <dl className="facts">
                <div><dt>{t("Price is given in")}</dt><dd>{unit}</dd></div>
                <div><dt>{t("Government price")}</dt><dd>{t(COMMODITIES[crop].support)}</dd></div>
                <div><dt>{t("Usual buyers")}</dt><dd>{t(COMMODITIES[crop].buyers)}</dd></div>
              </dl>
              <p className="muted small-note">{t("The government price changes every season. Check it on the CACP website.")}</p>
            </Panel>
          )}
          <NotConnected
            icon="chart"
            title={t("Today's market prices")}
            about={t("The app does not receive market prices yet, so it shows none. Check today's price here:")}
            needs={t("An API key for the official Agmarknet data and a server connection.")}
            links={PRICE_SITES}
          />
        </div>

        {crop && (
          <>
            {notes.length > 0 && (
              <Panel icon="chart" title={t("The prices I was told")} badge={<DataBadge kind="input" />}>
                {best && (
                  <p className="stage-text">
                    <b>{t("Highest after costs: {market}, {price}", { market: best.market, price: `${formatINR(netPrice(best))} (${unit})` })}</b>{" "}
                    <span className="muted">{t("Among your notes from the same week. Also compare weighing, trust and when you are paid.")}</span>
                  </p>
                )}
                <PriceNotesChart key={crop} notes={notes} unit={unit} />
              </Panel>
            )}
            <Records
              key={crop}
              crop={crop}
              name="pr"
              title={t("What price were you told?")}
              listTitle={t("My price notes")}
              empty={t("No price notes yet. Ask two or more buyers and compare.")}
              fields={[
                { id: "date", label: "Date", type: "date", required: true },
                { id: "market", label: "Market or buyer", type: "text", maxLength: MAX_MARKET, required: true },
                { id: "price", label: "Price", type: "number", unit: unitsOf(crop).price, required: true },
                { id: "costs", label: "Transport and fees (optional)", type: "number", unit: unitsOf(crop).price },
              ]}
              make={makePrice}
              log={saved}
              setLog={setSaved}
              lines={(e) => [
                `${e.market} · ${formatINR(e.price)} (${unit})`,
                e.costs > 0 && t("After costs: {price}", { price: formatINR(netPrice(e)) }),
              ]}
            />
          </>
        )}
        <Panel icon="check" title={t("What you can use now")}>
          <PageLinks ids={["sell", "profit", "after-harvest"]} onNavigate={onNavigate} />
        </Panel>
      </div>
    </>
  );
}

export default MarketPage;
