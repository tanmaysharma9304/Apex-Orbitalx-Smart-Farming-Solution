import { useState } from "react";
import FarmFacts from "../components/farm/FarmFacts";
import FarmMap from "../components/farm/FarmMap";
import FarmPhotos from "../components/farm/FarmPhotos";
import FarmSetup from "../components/farm/FarmSetup";
import DataBadge from "../components/ui/DataBadge";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import { useFarm } from "../context/FarmContext";
import { useFields } from "../context/FieldsContext";
import { useJourney } from "../context/JourneyContext";
import { useLanguage } from "../i18n/LanguageContext";
import { fieldName } from "../lib/farmFields";
import PageHeader from "./PageHeader";

// Farm setup, then the saved farm with its map and photos.
function MyFarmPage({ onNavigate }) {
  const { t } = useLanguage();
  const { farm, draft, saveFarm } = useFarm();
  const { crop } = useJourney();
  const { fields, active, rename, remove } = useFields();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const field = fields.find((f) => f.id === active);
  // "Cancel" on a field that was just added takes it away again.
  const unused = !farm && !draft?.place && !crop && fields.length > 1;

  if (!farm || editing) {
    return (
      <>
        <PageHeader title={t("My Farm")} subtitle={t("4 short steps. You can change the answers later.")} />
        <div className="work narrow">
          <FarmSetup farm={farm ?? draft} name={field.name}
            onCancel={farm ? () => setEditing(false) : unused ? () => remove(active) : undefined}
            onSave={(next, name) => { saveFarm(next); rename(name); onNavigate("recommend"); }} />
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title={t("My Farm")} subtitle={t("What you told us about your farm")} />
      <div className="work">
        <Panel icon="pin" title={fields.length > 1 || field.name ? fieldName(field, t) : t("Farm details")} badge={<DataBadge kind="input" />}
          action={<button type="button" className="btn ghost" onClick={() => setEditing(true)}>{t("Change")}</button>}>
          <FarmFacts farm={farm} />
          <FarmMap place={farm.place} />
          {fields.length > 1 && (asking ? (
            <div className="confirm field-delete" role="group" aria-label={t("Delete this field")}>
              <p><b>{t("Delete {name} with its crop, records and photos? This cannot be undone.", { name: fieldName(field, t) })}</b></p>
              <button type="button" className="btn" onClick={() => remove(active)}>{t("Yes, delete")}</button>
              <button type="button" className="btn ghost" onClick={() => setAsking(false)}>{t("Keep it")}</button>
            </div>
          ) : <button type="button" className="link field-delete" onClick={() => setAsking(true)}>{t("Delete this field")}</button>)}
        </Panel>
        <FarmPhotos farm={farm} />
        <Panel icon="layers" title={t("More about your land")}>
          <PageLinks ids={["fields", "soil"]} onNavigate={onNavigate} />
        </Panel>
      </div>
    </>
  );
}

export default MyFarmPage;
