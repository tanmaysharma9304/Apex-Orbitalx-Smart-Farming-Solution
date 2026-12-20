import AreaSketch from "../components/fields/AreaSketch";
import FieldForm from "../components/fields/FieldForm";
import FieldPhoto from "../components/fields/FieldPhoto";
import Records from "../components/lifecycle/Records";
import AreaSoilPanel from "../components/soil/AreaSoilPanel";
import Panel from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { useAllFields } from "../hooks/useAllFields";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import { MAX_NOTE, MOISTURE, OBSERVATIONS_KEY, listOf, makeObservation, placesOf } from "../lib/fields";
import { distanceKm } from "../lib/place";
import { deletePhoto, savePhoto } from "../lib/photoStore";
import PageHeader from "./PageHeader";

// The farmer's fields, and what they see on the ground: soil wetness, notes
// and photos with a place. Everything stays in this browser.
function FieldsPage({ onNavigate }) {
  const { t, locale } = useLanguage();
  const { farmer } = useAuth();
  const { fields, removeOld } = useAllFields();
  const [savedNotes, setNotes] = useFarmerStorage(OBSERVATIONS_KEY, null);
  const notes = listOf(savedNotes);
  const nameOf = (id) => fields.find((f) => f.id === id)?.name ?? "";
  const removePhoto = (id) => deletePhoto(farmer.farmer_id, id).catch(() => {});

  // A field's ground notes and photos go with it.
  const removeField = (id) => {
    notes.filter((n) => n.fieldId === id && n.photo).forEach((n) => removePhoto(n.id));
    const restNotes = notes.filter((n) => n.fieldId !== id);
    setNotes(restNotes.length ? restNotes : null);
    removeOld(id);
  };
  const keepPhoto = async (entry, raw) => {
    if (!entry.photo) return null;
    try {
      await savePhoto(farmer.farmer_id, entry.id, raw.photo);
      return null;
    } catch {
      return { photo: "The photo could not be saved. Try another photo." };
    }
  };

  return (
    <>
      <PageHeader title={t("Field Notes")} subtitle={t("Your fields and what you see on the ground")} />
      <div className="work">
        <FieldForm
          fields={fields}
          noteCount={(id) => notes.filter((n) => n.fieldId === id).length}
          onDelete={removeField}
          onNavigate={onNavigate}
        />

          <Records
            name="ob"
            title={t("What do you see on the ground?")}
            listTitle={t("My ground notes")}
            empty={t("No ground notes yet.")}
            fields={[
              { id: "fieldId", label: "Field", type: "select", options: fields.map((f) => [f.id, f.name]), required: true },
              { id: "date", label: "Date", type: "date", required: true },
              { id: "moisture", label: "Soil wetness (by hand)", type: "select", options: MOISTURE },
              { id: "note", label: "Note (optional)", type: "text", maxLength: MAX_NOTE },
              { id: "photo", label: "Photo (optional)", type: "photo" },
              { id: "place", label: "Where? (optional)", type: "place" },
            ]}
            make={(_, raw, now) => makeObservation(fields, raw, now)}
            log={savedNotes}
            setLog={setNotes}
            onEntry={keepPhoto}
            onRemove={removePhoto}
            lines={(e) => [
              [nameOf(e.fieldId), t(MOISTURE.find(([id]) => id === e.moisture)?.[1] ?? "")].filter(Boolean).join(" · "),
              e.note,
              e.place && t("{km} km from Sindhanur town", { km: distanceKm(e.place).toLocaleString(locale, { maximumFractionDigits: 1 }) }),
              e.photo && <FieldPhoto id={e.id} alt={t("Photo of {field}", { field: nameOf(e.fieldId) })} />,
            ]}
            summary={
              <p className="muted small-note records-note">
                {t("Photos and places stay on this device. They are not uploaded, and the app does not judge the photos.")}
              </p>
            }
          />

        <Panel icon="pin" title={t("My fields around Sindhanur")}>
          <AreaSketch points={placesOf(fields)} empty={t("No field has a saved location yet.")} />
        </Panel>
        <AreaSoilPanel />
      </div>
    </>
  );
}

export default FieldsPage;
