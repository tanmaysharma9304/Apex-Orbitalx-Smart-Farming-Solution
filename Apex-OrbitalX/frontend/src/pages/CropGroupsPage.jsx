import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import CropGroupsPanel from "../components/widgets/CropGroupsPanel";
import { CROP_GROUPS } from "../data/cropGroups";
import { CROPS, pick } from "../data/crops";
import { useFarmerStorage } from "../hooks/useFarmerStorage";
import { useLanguage } from "../i18n/LanguageContext";
import PageHeader from "./PageHeader";

// Original Crop Groups page: group tiles + searchable crop table.
// The original's "Suitability" column was invented, so it is not shown.
// Season, water need and duration are GENERAL GUIDANCE.
function CropGroupsPage({ onNavigate }) {
  const { t, lang } = useLanguage();
  const [group, setGroup] = useState(CROP_GROUPS[0].id);
  const [query, setQuery] = useState("");
  const [, setHandbookCrop] = useFarmerStorage("handbookCrop", null);

  const q = query.trim().toLowerCase();
  const list = CROPS.filter((c) =>
    q ? c.names.some((n) => n.toLowerCase().includes(q)) : c.group === group);

  const openHandbook = (crop) => {
    setHandbookCrop(crop.handbook);
    onNavigate("handbook");
  };

  return (
    <>
      <PageHeader title={t("Crop Groups")} subtitle={t("Crops commonly grown in Sindhanur Taluk")} />
      <div className="work">
        <CropGroupsPanel onNavigate={onNavigate} selected={q ? null : group} onSelect={(id) => { setGroup(id); setQuery(""); }} />
        <section className="panel">
          <div className="ph">
            <h3 className="s">{q ? t("Search results") : t(CROP_GROUPS.find((g) => g.id === group).name)}</h3>
            <DataBadge kind="guidance" />
            <label className="field crop-search">
              <input type="search" placeholder={t("Search crops")} aria-label={t("Search crops")} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t("Crop")}</th><th>{t("Season")}</th><th>{t("Water need")}</th><th>{t("Duration (days)")}</th><th>{t("Handbook")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id}>
                    <td><b>{pick(c.names, lang)}</b></td>
                    <td>{c.seasons.map((s) => t(s)).join(" / ")}</td>
                    <td><span className={`pill ${{ Low: "Good", Medium: "Fair", High: "Poor" }[c.water]}`}>{t(c.water)}</span></td>
                    <td>{c.days}</td>
                    <td>
                      {c.handbook
                        ? <button type="button" className="link" onClick={() => openHandbook(c)}>{t("Open")}</button>
                        : <span className="muted">–</span>}
                    </td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr><td colSpan="5" className="muted">{t("No crop matches \"{q}\".", { q: query })}</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="muted small-note">
            {t("Typical values for the region, not a recommendation for your field. Crop suitability for your field arrives in Phase 5.")}
          </p>
        </section>
      </div>
    </>
  );
}

export default CropGroupsPage;
