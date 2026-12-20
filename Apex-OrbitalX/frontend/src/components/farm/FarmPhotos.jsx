import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useFarmerStorage } from "../../hooks/useFarmerStorage";
import { useLanguage } from "../../i18n/LanguageContext";
import { listOf } from "../../lib/fields";
import { formatDate, parseISODate, toISODate } from "../../lib/format";
import { locate } from "../../lib/geolocate";
import { deletePhoto, savePhoto } from "../../lib/photoStore";
import { placeError } from "../../lib/place";
import FieldPhoto from "../fields/FieldPhoto";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";

// Field photos with a place: [{ id, date, place, from: "device" | "farm" }].
// The pictures stay in this browser (lib/photoStore.js).
function FarmPhotos({ farm }) {
  const { t, locale } = useLanguage();
  const { farmer } = useAuth();
  const [saved, setSaved] = useFarmerStorage("farmPhotos", null);
  const [state, setState] = useState(""); // "" | "busy" | English message key
  const photos = listOf(saved);

  const onFile = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    setState("busy");
    const id = Date.now();
    try {
      await savePhoto(farmer.farmer_id, id, file);
    } catch {
      input.value = "";
      setState("The photo could not be saved. Try another photo.");
      return;
    }
    // Use the device's position when it is near Sindhanur, otherwise the farm pin.
    const here = await locate().catch(() => null);
    const useHere = here && !placeError(here);
    setSaved([{ id, date: toISODate(id), place: useHere ? here : farm.place, from: useHere ? "device" : "farm" }, ...photos]);
    input.value = "";
    setState("Saved.");
  };
  const remove = (id) => {
    deletePhoto(farmer.farmer_id, id).catch(() => {});
    const rest = photos.filter((p) => p.id !== id);
    setSaved(rest.length ? rest : null);
    setState("Photo deleted.");
  };

  return (
    <Panel icon="camera" title={t("Field photos")} badge={<DataBadge kind="input" />}>
      <p className="stage-text">{t("Take photos in your field. Each photo is saved with its place and date.")}</p>
      <label className={`btn photo-btn${state === "busy" ? " busy" : ""}`}>
        {state === "busy" ? t("Saving…") : t("Add a photo")}
        <input type="file" accept="image/*" disabled={state === "busy"} onChange={onFile} />
      </label>
      <p role="status" className="small-note">{state && state !== "busy" && t(state)}</p>
      {photos.length > 0 && (
        <ul className="photo-grid">
          {photos.map((p) => {
            const date = formatDate(parseISODate(p.date), locale, { day: "numeric", month: "short", year: "numeric" });
            return (
              <li key={p.id} className="card">
                <FieldPhoto id={p.id} alt={t("Field photo from {date}", { date })} />
                <b>{date}</b>
                <small className="muted">
                  {p.place.lat.toFixed(5)}, {p.place.lng.toFixed(5)} · {p.from === "device" ? t("Place from this device") : t("Place from your farm pin")}
                </small>
                <button type="button" className="link" aria-label={t("Delete photo from {date}", { date })} onClick={() => remove(p.id)}>{t("Delete")}</button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted small-note">{t("Photos are not uploaded, and the app does not judge them.")}</p>
    </Panel>
  );
}

export default FarmPhotos;
