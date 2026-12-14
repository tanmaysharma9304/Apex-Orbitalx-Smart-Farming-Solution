import Icon from "../components/ui/Icon";
import { usePreferences } from "../context/PreferencesContext";
import { useLanguage } from "../i18n/LanguageContext";
import { LANGUAGES } from "../i18n/translations";
import PageHeader from "./PageHeader";

// Same layout as the original Settings page. Differences:
//   - Location is fixed to Sindhanur (no district picker).
//   - The original notification toggles are not shown: nothing sent
//     notifications, so the switches did nothing.
function Settings() {
  const { t, lang, setLang } = useLanguage();
  const { theme, setTheme, units, setUnits } = usePreferences();

  return (
    <>
      <PageHeader title={t("Settings")} subtitle={t("Personalise how Apex OrbitalX works for you")} />
      <div className="work">
        <section className="panel" style={{ maxWidth: 640 }}>
          <div className="field" style={{ marginBottom: 12 }}>
            <span>{t("Location")}</span>
            <div className="fixed-value">
              <Icon name="pin" />
              <span>
                <b>{t("Sindhanur Taluk, Raichur district, Karnataka")}</b>
                <small className="muted">{t("Apex OrbitalX currently serves Sindhanur Taluk only.")}</small>
              </span>
            </div>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="slang">{t("Language")}</label>
            <select id="slang" value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>

          <div className="field" style={{ marginBottom: 6 }}>
            <span>{t("Temperature unit")}</span>
            <div className="tabs">
              {[["C", "Celsius"], ["F", "Fahrenheit"]].map(([code, name]) => (
                <button key={code} type="button" aria-pressed={units === code} onClick={() => setUnits(code)}>
                  {t(name)}
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ margin: "12px 0 6px" }}>
            <span>{t("Theme")}</span>
            <div className="tabs">
              {[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([code, name]) => (
                <button key={code} type="button" aria-pressed={theme === code} onClick={() => setTheme(code)}>
                  {t(name)}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export default Settings;
