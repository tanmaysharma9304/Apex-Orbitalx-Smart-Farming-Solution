import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { distanceKm } from "../../lib/place";

const REASONS = {
  1: "Location is blocked. Allow it in your browser settings, or save without it.",
  2: "Your location was not found. Try again outdoors.",
  3: "Finding your location took too long. Try again outdoors.",
};

// Reads the device's position only when the farmer presses the button.
// value is { lat, lng } or "".
function PlaceInput({ id, value, onChange, describedBy }) {
  const { t, locale } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const locate = () => {
    if (!navigator.geolocation) {
      setProblem("This device cannot give a location.");
      return;
    }
    setBusy(true);
    setProblem("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        onChange({ lat: Math.round(coords.latitude * 1e5) / 1e5, lng: Math.round(coords.longitude * 1e5) / 1e5 });
      },
      (error) => {
        setBusy(false);
        setProblem(REASONS[error.code] || REASONS[2]);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

  return (
    <div className="place-input">
      <button type="button" id={id} className="btn ghost" onClick={locate} disabled={busy} aria-describedby={describedBy}>
        {busy ? t("Finding your location…") : value ? t("Update location") : t("Use my location")}
      </button>
      {value && (
        <>
          <span>{t("{km} km from Sindhanur town", { km: distanceKm(value).toLocaleString(locale, { maximumFractionDigits: 1 }) })}</span>
          <button type="button" className="link" onClick={() => onChange("")}>{t("Remove")}</button>
        </>
      )}
      <small role="status" className="form-error">{problem && t(problem)}</small>
    </div>
  );
}

export default PlaceInput;
