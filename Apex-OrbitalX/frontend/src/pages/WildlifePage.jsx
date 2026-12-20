import AreaSketch from "../components/fields/AreaSketch";
import Records from "../components/lifecycle/Records";
import DataBadge from "../components/ui/DataBadge";
import NotConnected, { LinkList } from "../components/ui/NotConnected";
import Panel from "../components/ui/Panel";
import { ELEPHANT_SAFETY, WILDLIFE_CONTACTS } from "../data/wildlife";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { MAX_NOTE, listOf } from "../lib/fields";
import { distanceKm } from "../lib/place";
import { SIGHTINGS_KEY, SIGHTING_KINDS, makeSighting } from "../lib/sightings";
import PageHeader from "./PageHeader";

// Elephant safety. No tracking source exists, so the page never shows a live
// position or an "all clear": only the farmer's own notes are on the sketch.
function WildlifePage() {
  const { t, locale } = useLanguage();
  const [saved, setSaved] = useFarmerStorage(SIGHTINGS_KEY, null);
  const kind = (id) => t(SIGHTING_KINDS.find(([k]) => k === id)[1]);
  const points = listOf(saved).filter((s) => s.place).map((s) => ({ id: s.id, label: kind(s.kind), place: s.place }));

  return (
    <>
      <PageHeader title={t("Elephant Alerts")} subtitle={t("Stay safe and know whom to call")} />
      <div className="work">
        <div className="g2 g2-auto">
          <NotConnected
            icon="paw"
            title={t("Live elephant alerts")}
            about={t("The app receives no elephant tracking or forest alerts. If nothing is shown here, it does not mean the area is safe.")}
            needs={t("An official alert feed shared by the Karnataka Forest Department.")}
          >
            <p className="stage-text">
              {t("We found no official record of wild elephants living in Sindhanur. In Karnataka they live mainly in the southern forests, such as Bandipur and Nagarahole.")}
            </p>
          </NotConnected>
          <Panel icon="alert" title={t("Elephant nearby? Call now")}>
            <LinkList links={WILDLIFE_CONTACTS} />
          </Panel>
        </div>

        <Panel icon="info" title={t("How to stay safe")} badge={<DataBadge kind="guidance" />}>
          <ul className="stage-planned">
            {ELEPHANT_SAFETY.map((text) => <li key={text}>{t(text)}</li>)}
          </ul>
        </Panel>

        <Panel icon="pin" title={t("Where I noted elephants")} badge={<DataBadge kind="input" />}>
          <AreaSketch points={points} empty={t("None of your notes has a location.")} />
        </Panel>
        <Records
          name="el"
          title={t("Note a sighting")}
          listTitle={t("My sightings")}
          empty={t("No sightings saved.")}
          fields={[
            { id: "date", label: "Date", type: "date", required: true },
            { id: "kind", label: "What did you notice?", type: "select", options: SIGHTING_KINDS, required: true },
            { id: "note", label: "Note (optional)", type: "text", maxLength: MAX_NOTE },
            { id: "place", label: "Where? (optional)", type: "place" },
          ]}
          make={(_, raw, now) => makeSighting(raw, now)}
          log={saved}
          setLog={setSaved}
          lines={(e) => [
            kind(e.kind),
            e.note,
            e.place && t("{km} km from Sindhanur town", { km: distanceKm(e.place).toLocaleString(locale, { maximumFractionDigits: 1 }) }),
          ]}
          summary={<p className="stage-text"><b>{t("These notes are only for you. They warn nobody. In danger, call 1926 or 112.")}</b></p>}
        />
      </div>
    </>
  );
}

export default WildlifePage;
