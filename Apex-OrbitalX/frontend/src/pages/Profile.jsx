import { useState } from "react";
import Icon from "../components/ui/Icon";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// The authenticated farmer's details, straight from the backend
// (/api/login or /api/farmers/me). "Refresh profile" re-checks the token;
// if it has expired the app returns to the login page with a message.
function Profile() {
  const { farmer, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // {type, text}

  async function handleRefresh() {
    setBusy(true);
    setMessage(null);
    try {
      await refreshProfile();
      setMessage({ type: "ok", text: t("Profile is up to date.") });
    } catch (err) {
      // 401s are handled by App (session ends); anything else is shown here.
      setMessage({ type: "err", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    ["Farmer ID", farmer.farmer_id],
    ["Phone", farmer.phone],
    ["Village", farmer.village || "—"],
    ["Taluk", farmer.taluk || "—"],
    ["District", farmer.district || "—"],
  ];

  return (
    <>
      <PageHeader title={t("My Profile")} subtitle={t("Your account details")} />
      <div className="work">
        <section className="panel" style={{ maxWidth: 640 }}>
          <div className="ph">
            <h3 className="s"><Icon name="user" />{farmer.full_name}</h3>
          </div>
          <dl className="profile-list">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="soon-actions">
            <button type="button" className="btn" onClick={handleRefresh} disabled={busy}>
              {busy ? t("Checking...") : t("Refresh profile")}
            </button>
          </div>
          {message && (
            <p className={`profile-msg ${message.type}`} role={message.type === "err" ? "alert" : "status"}>
              {message.text}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export default Profile;
