import ndviSample from "../../assets/simulated/ndvi-sample-simulated.jpg";
import { useLanguage } from "../../i18n/LanguageContext";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";

// Original wNdvi() panel and image, kept for the design - but the image is a
// SIMULATED illustration, not a satellite observation. It is labelled in the
// header, on the image itself and in the caption.
function NdviPanel() {
  const { t } = useLanguage();
  return (
    <Panel icon="layers" title={t("Field Overview (NDVI)")} badge={<DataBadge kind="simulated" />}>
      <div className="ndvi">
        <div className="cv">
          <img
            className="ndviimg"
            src={ndviSample}
            width="734"
            height="353"
            alt={t("Simulated NDVI illustration - not a real satellite image")}
          />
          <span className="sim-stamp" aria-hidden="true">{t("SIMULATED")}</span>
        </div>
        <div className="legend">
          <i />
          <div>
            <span>{t("High")}<small>({t("Vegetation")})</small></span>
            <span>{t("Low")}<small>({t("Stressed")})</small></span>
          </div>
        </div>
      </div>
      <p className="muted small-note">
        {t("Sample image for illustration only. It is not a satellite observation of your fields. Real satellite (Sentinel-2) data is not connected yet.")}
      </p>
    </Panel>
  );
}

export default NdviPanel;
