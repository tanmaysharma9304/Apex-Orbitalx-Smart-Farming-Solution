import { useForecast } from "../../context/ForecastContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatMm } from "../../lib/format";
import { rainNextDays, sortByLevel } from "../../lib/weatherRisk";
import DataBadge from "../ui/DataBadge";
import Icon from "../ui/Icon";
import Panel from "../ui/Panel";
import { HAZARD_NAMES, riskAdvice } from "./riskText";

// Original wAdv() tiles (same colours and layout). Text is generated from the
// real forecast plus general good practice - no invented cyclone advice.
function AdvisoryPanel({ onNavigate }) {
  const { status, data, risks } = useForecast();
  const { t } = useLanguage();
  const ready = status === "ready" && data;
  const rain3 = ready ? rainNextDays(data.days, 3) : null;
  const rain2 = ready ? rainNextDays(data.days, 2) : null;
  const top = sortByLevel(risks)[0];
  const notReady = status === "error" ? t("Live weather is unavailable right now.") : t("Waiting for the live forecast.");

  const tiles = [
    {
      tone: "a-red",
      icon: "alert",
      title: t("Weather risk"),
      text: !ready
        ? notReady
        : top && top.level !== "Low"
          ? `${t(HAZARD_NAMES[top.id])}: ${riskAdvice(top, t)}`
          : t("No significant weather risk estimated for the next 16 days."),
    },
    {
      tone: "a-grn",
      icon: "sprout",
      title: t("Crop care"),
      text: !ready
        ? notReady
        : rain3 >= 20
          ? t("About {mm} of rain in the next 3 days. Clear field drainage before it arrives.", { mm: formatMm(rain3) })
          : t("Dry next 3 days ({mm}). A good window for weeding and field work.", { mm: formatMm(rain3) }),
    },
    {
      tone: "a-blu",
      icon: "bag",
      title: t("Fertilizer"),
      text: !ready
        ? notReady
        : rain2 >= 10
          ? t("Rain expected in 2 days. Delay top-dressing so fertilizer is not washed away.")
          : t("Top-dress only on moist soil and follow your Soil Health Card dose."),
    },
    {
      tone: "a-yel",
      icon: "info",
      title: t("General"),
      text: t("Check official IMD/KSNDMC warnings and confirm practices with your Raitha Samparka Kendra."),
    },
  ];

  return (
    <Panel
      icon="doc"
      title={t("Advisory for You")}
      badge={<DataBadge kind="estimate" title={t("Based on the live forecast and general good practice")} />}
    >
      <div className="adv">
        {tiles.map((tile) => (
          <button key={tile.tone} type="button" className={tile.tone} onClick={() => onNavigate("advisory")}>
            <Icon name={tile.icon} />
            <div>
              <b>{tile.title}</b>
              <span>{tile.text}</span>
            </div>
          </button>
        ))}
      </div>
    </Panel>
  );
}

export default AdvisoryPanel;
