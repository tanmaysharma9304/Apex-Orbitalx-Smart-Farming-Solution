import AreaSketch from "../components/fields/AreaSketch";
import NotConnected from "../components/ui/NotConnected";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import NdviPanel from "../components/widgets/NdviPanel";
import { IMAGE_SITES, SENSORS } from "../data/sensors";
import { useAllFields } from "../hooks/useAllFields";
import { useLanguage } from "../i18n/LanguageContext";
import { placesOf } from "../lib/fields";
import PageHeader from "./PageHeader";

// What satellites can show here, and plainly what is not connected yet.
function SatellitePage({ onNavigate }) {
  const { t } = useLanguage();
  const { fields } = useAllFields();

  return (
    <>
      <PageHeader title={t("Satellite View")} subtitle={t("What satellites can show about your fields")} />
      <div className="work">
        <NotConnected
          icon="sat"
          title={t("Real satellite images")}
          about={t("The app does not receive satellite images yet, so it has no image dates or crop health for your fields.")}
          needs={t("A free Copernicus or NASA account for the server, and the outline of each field.")}
          links={IMAGE_SITES}
        >
          <p className="stage-text">{t("You can see real images on these official websites now:")}</p>
        </NotConnected>

        <Panel icon="layers" title={t("Satellites planned for the app")} badge={<span className="pill Medium">{t("Planned")}</span>}>
          <ul className="crop-compare">
            {SENSORS.map((s) => (
              <li key={s.id} className="card">
                <h4>{s.name}</h4>
                <p className="stage-text">{t(s.sees)}</p>
                <dl className="facts">
                  <div><dt>{t("Smallest detail")}</dt><dd>{t(s.pixel)}</dd></div>
                  <div><dt>{t("New image")}</dt><dd>{t(s.repeat)}</dd></div>
                  <div><dt>{t("Clouds")}</dt><dd>{t(s.clouds)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="g2 g2-auto">
          <Panel icon="pin" title={t("My fields around Sindhanur")}>
            <AreaSketch points={placesOf(fields)} empty={t("No field has a saved location yet.")} />
            <button type="button" className="btn stage-action" onClick={() => onNavigate("fields")}>{t("Open My Fields")}</button>
          </Panel>
          <NdviPanel />
        </div>

        <div className="g2 g2-auto">
          <NotConnected
            icon="chart"
            title={t("Past satellite greenness")}
            about={t("A monthly greenness record for Sindhanur from 2015 to 2025 exists in the project files, but it is not shown yet.")}
            needs={t("Its source and area must be checked first. Several monsoon months are also missing or covered by clouds.")}
          />
          <Panel icon="check" title={t("What you can use now")}>
            <PageLinks ids={["monitoring", "history", "weather"]} onNavigate={onNavigate} />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default SatellitePage;
