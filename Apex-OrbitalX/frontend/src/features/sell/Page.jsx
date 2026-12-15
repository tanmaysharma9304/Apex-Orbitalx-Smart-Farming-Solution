import Checklist from "../../components/lifecycle/Checklist";
import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import Records from "../../components/lifecycle/Records";
import StagePage from "../../components/lifecycle/StagePage";
import StockFacts from "../../components/lifecycle/StockFacts";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatINR } from "../../lib/format";
import { entriesOf } from "../../lib/log";
import { HARVEST_KEY, MAX_BUYER, SALES_KEY, makeSale, saleValue, stockOf, unitsOf } from "../../lib/stock";
import PriceCheck from "./PriceCheck";
import { sellingChecklist } from "./selling";
import stage from "./stage";

function Page({ onNavigate }) {
  const { crop } = useJourney();
  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      <PriceCheck onNavigate={onNavigate} />
      {crop ? <CropSales key={crop} crop={crop} /> : <NeedsCrop />}
    </StagePage>
  );
}

function CropSales({ crop }) {
  const { t, locale } = useLanguage();
  const [log, setLog] = useFarmerStorage(SALES_KEY, null);
  const [harvests] = useFarmerStorage(HARVEST_KEY, null);
  const sales = entriesOf(log, crop);
  const stock = stockOf(entriesOf(harvests, crop), sales);
  const units = unitsOf(crop);
  const sum = (e) => t("{amount} {unit} × {price} = {total}", {
    amount: e.amount.toLocaleString(locale),
    unit: t(units.amount),
    price: `₹${e.price.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(e.price) ? 0 : 2 })}`,
    total: formatINR(saleValue(e)),
  });
  // The sum while the farmer types, only once the whole form can be saved.
  const preview = (raw) => {
    const { entry } = makeSale(crop, raw, Date.now());
    return entry ? sum(entry) : null;
  };

  return (
    <>
      <Checklist
        title={t("When you sell")}
        note={t("General good practice. The app does not buy, sell or advise on price.")}
        storageKey="sellChecklist"
        crop={crop}
        items={sellingChecklist(crop)}
      />
      <Records
        crop={crop}
        name="sl"
        title={t("What did you sell?")}
        listTitle={t("My sales record")}
        empty={t("Nothing recorded for this crop yet.")}
        fields={[
          { id: "date", label: "Date", type: "date", required: true },
          { id: "amount", label: "Amount", unit: units.amount, type: "number", required: true },
          { id: "price", label: "Price", unit: units.price, type: "number", required: true },
          { id: "buyer", label: "Buyer (optional)", type: "text", maxLength: MAX_BUYER },
        ]}
        make={makeSale}
        log={log}
        setLog={setLog}
        preview={preview}
        lines={(e) => [sum(e), e.buyer]}
        summary={(sales.length > 0 || stock.harvested != null) && <StockFacts crop={crop} stock={stock} money />}
      />
    </>
  );
}

export default Page;
