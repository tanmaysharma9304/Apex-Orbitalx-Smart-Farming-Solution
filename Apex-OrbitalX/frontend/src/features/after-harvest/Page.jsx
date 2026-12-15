import Checklist from "../../components/lifecycle/Checklist";
import NeedsCrop from "../../components/lifecycle/NeedsCrop";
import OfficialNotes from "../../components/lifecycle/OfficialNotes";
import RainAhead from "../../components/lifecycle/RainAhead";
import Records from "../../components/lifecycle/Records";
import StagePage from "../../components/lifecycle/StagePage";
import StockFacts from "../../components/lifecycle/StockFacts";
import { useJourney } from "../../context/JourneyContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { entriesOf } from "../../lib/log";
import { HARVEST_KEY, PLACES, SALES_KEY, makeHarvest, stockOf, unitsOf } from "../../lib/stock";
import stage from "./stage";
import { storageChecklist } from "./storage";

function Page({ onNavigate }) {
  const { crop } = useJourney();
  return (
    <StagePage stage={stage} onNavigate={onNavigate}>
      {crop ? <CropStorage key={crop} crop={crop} /> : <NeedsCrop />}
    </StagePage>
  );
}

function CropStorage({ crop }) {
  const { t, locale } = useLanguage();
  const [log, setLog] = useFarmerStorage(HARVEST_KEY, null);
  const [sales] = useFarmerStorage(SALES_KEY, null);
  const harvests = entriesOf(log, crop);
  const unit = unitsOf(crop).amount;
  const cane = crop === "Sugarcane";

  return (
    <>
      <Checklist
        title={cane ? t("From field to mill") : t("Dry, clean and store")}
        note={t("General good practice, not checked for your crop or store.")}
        storageKey="storageChecklist"
        crop={crop}
        items={storageChecklist(crop)}
      />
      <div className="g2 g2-auto">
        <RainAhead />
        <OfficialNotes crop={crop} topic="harvest" />
      </div>
      <Records
        crop={crop}
        name="hv"
        title={t("How much did you harvest?")}
        listTitle={t("My harvest record")}
        empty={t("Nothing recorded for this crop yet.")}
        fields={[
          { id: "date", label: "Date", type: "date", required: true },
          { id: "amount", label: "Amount", unit, type: "number", required: true },
          { id: "place", label: "Where is it now? (optional)", type: "select", options: PLACES },
        ]}
        make={makeHarvest}
        log={log}
        setLog={setLog}
        lines={(e) => [`${e.amount.toLocaleString(locale)} ${t(unit)}`, t(PLACES.find(([id]) => id === e.place)?.[1] ?? "")]}
        summary={harvests.length > 0 && <StockFacts crop={crop} stock={stockOf(harvests, entriesOf(sales, crop))} />}
      />
    </>
  );
}

export default Page;
