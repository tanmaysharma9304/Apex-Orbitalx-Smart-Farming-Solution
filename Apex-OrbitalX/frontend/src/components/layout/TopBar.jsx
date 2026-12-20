import { useCallback, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useForecast } from "../../context/ForecastContext";
import { sortByLevel } from "../../lib/weatherRisk";
import { HAZARD_NAMES, riskSummary } from "../widgets/riskText";
import { usePreferences } from "../../context/PreferencesContext";
import { useDismiss } from "../../hooks/useDismiss";
import { useLanguage } from "../../i18n/LanguageContext";
import { LANGUAGES } from "../../i18n/translations";
import Icon from "../ui/Icon";

// Sticky navy top bar (original .top markup):
// [menu] [Sindhanur chip] ......... [theme] [bell] [language] [profile]
// The original's location <select> (5 districts) and "Demo: drought" button
// are intentionally gone: the app serves Sindhanur only and shows no demo toggles.
function TopBar({ sideOpen, onOpenSide, onNavigate }) {
  const { t, lang, setLang } = useLanguage();
  const { isDark, toggleTheme, units } = usePreferences();
  const { farmer, logout } = useAuth();
  const [openMenu, setOpenMenu] = useState(null); // "bell" | "user" | null
  const { status, risks } = useForecast();
  // Bell lists estimated risks above Low; the red dot shows only for High.
  const raised = sortByLevel(risks).filter((r) => r.level !== "Low");
  const hasHigh = raised.some((r) => r.level === "High");

  const bellRef = useRef(null);
  const userRef = useRef(null);
  const close = useCallback(() => setOpenMenu(null), []);
  useDismiss(bellRef, openMenu === "bell", close);
  useDismiss(userRef, openMenu === "user", close);

  const toggle = (name) => setOpenMenu((current) => (current === name ? null : name));
  const go = (page) => {
    close();
    onNavigate(page);
  };

  return (
    <header className="top">
      <button
        type="button"
        className="iconbtn burger"
        aria-label={t("Open menu")}
        aria-controls="side"
        aria-expanded={sideOpen}
        onClick={onOpenSide}
      >
        <Icon name="menu" />
      </button>

      <div className="chip loc-fixed" title={t("Apex OrbitalX currently serves Sindhanur Taluk only.")}>
        <Icon name="pin" style={{ width: 24, height: 24 }} />
        <span className="loc-text">{t("Sindhanur, Raichur")}</span>
      </div>

      <div className="sp" />

      <button
        type="button"
        className="iconbtn theme-btn"
        aria-label={t("Light / dark theme")}
        title={t("Light / dark theme")}
        onClick={toggleTheme}
      >
        {isDark ? "☀" : "☾"}
      </button>

      <div style={{ position: "relative" }} ref={bellRef}>
        <button
          type="button"
          className="iconbtn"
          aria-label={t("Notifications")}
          aria-expanded={openMenu === "bell"}
          aria-haspopup="true"
          onClick={() => toggle("bell")}
        >
          <Icon name="bell" style={{ width: 26, height: 26 }} />
          {hasHigh && <span className="dot" aria-hidden="true" />}
        </button>
        {openMenu === "bell" && (
          <div className="pop" role="dialog" aria-label={t("Notifications")}>
            <h4>{t("Notifications")}</h4>
            {status === "loading" && <p className="muted pop-empty">{t("Loading live forecast for Sindhanur…")}</p>}
            {status === "error" && <p className="muted pop-empty">{t("Live weather is unavailable right now.")}</p>}
            {status === "ready" && raised.length === 0 && (
              <p className="muted pop-empty">{t("No weather risks above Low in the next 16 days.")}</p>
            )}
            {raised.map((risk) => (
              <button key={risk.id} type="button" className="it" onClick={() => go("alerts")}>
                <span className={`badge ${risk.level}`}>{t(risk.level)}</span>
                <span>
                  <b>{t(HAZARD_NAMES[risk.id])}</b>
                  <small className="muted pop-sub">{riskSummary(risk, t, units)}</small>
                </span>
              </button>
            ))}
            {status === "ready" && (
              <small className="muted pop-sub">{t("Estimated from the forecast. Not an official warning.")}</small>
            )}
          </div>
        )}
      </div>

      <label className="chip lang">
        <Icon name="lang" style={{ width: 24, height: 24 }} />
        <select aria-label={t("Language")} value={lang} onChange={(e) => setLang(e.target.value)}>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        <Icon name="chev" className="chev" />
      </label>

      <div style={{ position: "relative" }} ref={userRef}>
        <button
          type="button"
          className="iconbtn"
          aria-label={t("Profile")}
          aria-expanded={openMenu === "user"}
          aria-haspopup="true"
          style={{ background: "rgba(255,255,255,.1)" }}
          onClick={() => toggle("user")}
        >
          <Icon name="user" style={{ width: 26, height: 26 }} />
        </button>
        {openMenu === "user" && (
          <div className="pop" role="menu" aria-label={t("Profile")}>
            <h4>{farmer.full_name || t("Farmer")}</h4>
            <small className="muted pop-sub">
              {[farmer.village, t("Sindhanur, Raichur")].filter(Boolean).join(" · ")}
            </small>
            <button type="button" className="it" role="menuitem" onClick={() => go("profile")}>
              <Icon name="user" /><span>{t("My Profile")}</span>
            </button>
            <button type="button" className="it" role="menuitem" onClick={() => go("farm")}>
              <Icon name="pin" /><span>{t("My Farm")}</span>
            </button>
            <button type="button" className="it" role="menuitem" onClick={() => go("more")}>
              <Icon name="grid" /><span>{t("More tools")}</span>
            </button>
            <button type="button" className="it" role="menuitem" onClick={() => go("settings")}>
              <Icon name="gear" /><span>{t("Settings")}</span>
            </button>
            <button type="button" className="it" role="menuitem" onClick={() => { close(); logout(); }}>
              <Icon name="arrow" /><span>{t("Sign out")}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default TopBar;
