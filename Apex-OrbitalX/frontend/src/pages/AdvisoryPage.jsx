import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import { HAZARD_NAMES, riskAdvice } from "../components/widgets/riskText";
import { useForecast } from "../context/ForecastContext";
import { useLanguage } from "../i18n/LanguageContext";
import { formatMm } from "../lib/format";
import { rainNextDays, sortByLevel } from "../lib/weatherRisk";
import PageHeader from "./PageHeader";

// Original Advisory page (category tabs + expandable cards with steps).
// Steps marked with the forecast come from LIVE Open-Meteo data through simple
// rules (ESTIMATE); the rest is general good practice (GENERAL GUIDANCE).
// The original's cyclone card and fixed fertilizer dose are not used.
function useAdvisories(t) {
  const { status, data, risks } = useForecast();
  const ready = status === "ready" && data;
  const wait = status === "error" ? t("Live weather is unavailable right now.") : t("Waiting for the live forecast.");
  const rain3 = ready ? rainNextDays(data.days, 3) : null;
  const rain2 = ready ? rainNextDays(data.days, 2) : null;
  const raised = sortByLevel(risks).filter((r) => r.level !== "Low");

  return [
    {
      id: "weather", cat: "Weather risk", tone: "a-red", icon: "alert", title: t("Weather risk"), fromForecast: true,
      short: !ready ? wait : raised.length ? t("{n} estimated risks above Low.", { n: raised.length }) : t("No significant weather risk estimated for the next 16 days."),
      steps: [
        ...(ready ? raised.map((r) => `${t(HAZARD_NAMES[r.id])} (${t(r.level)}): ${riskAdvice(r, t)}`) : []),
        t("Check official IMD/KSNDMC warnings each morning."),
      ],
    },
    {
      id: "crop", cat: "Crop care", tone: "a-grn", icon: "sprout", title: t("Crop care"), fromForecast: true,
      short: !ready ? wait : rain3 >= 20
        ? t("About {mm} of rain in the next 3 days. Clear field drainage before it arrives.", { mm: formatMm(rain3) })
        : t("Dry next 3 days ({mm}). A good window for weeding and field work.", { mm: formatMm(rain3) }),
      steps: [
        t("Clear field channels and outlets before heavy rain."),
        t("Stake tall crops such as maize before strong wind."),
        t("Inspect fields after rain for lodging and disease."),
      ],
    },
    {
      id: "fert", cat: "Fertilizer", tone: "a-blu", icon: "bag", title: t("Fertilizer"), fromForecast: true,
      short: !ready ? wait : rain2 >= 10
        ? t("Rain expected in 2 days. Delay top-dressing so fertilizer is not washed away.")
        : t("Top-dress only on moist soil and follow your Soil Health Card dose."),
      steps: [
        t("Use the dose on your Soil Health Card; get a soil test if you have none."),
        t("Split nitrogen into two doses to limit leaching."),
        t("Apply when the soil is moist, not waterlogged."),
      ],
    },
    {
      id: "general", cat: "General", tone: "a-yel", icon: "info", title: t("General"), fromForecast: false,
      short: t("Check official IMD/KSNDMC warnings and confirm practices with your Raitha Samparka Kendra."),
      steps: [
        t("Check this dashboard each morning."),
        t("Share warnings with neighbouring farmers."),
        t("Kisan Call Centre (free): 1800-180-1551."),
      ],
    },
  ];
}

function AdvisoryPage() {
  const { t } = useLanguage();
  const items = useAdvisories(t);
  const [filter, setFilter] = useState("All");
  const [open, setOpen] = useState(null);
  const list = items.filter((a) => filter === "All" || a.cat === filter);

  return (
    <>
      <PageHeader title={t("Advisory")} subtitle={t("Actions to take this week")} />
      <div className="work">
        <div className="tabs" role="group" aria-label={t("Filter by category")}>
          {["All", ...items.map((a) => a.cat)].map((c) => (
            <button key={c} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>{t(c)}</button>
          ))}
        </div>
        <div className="adv adv-page">
          {list.map((a) => {
            const isOpen = open === a.id;
            return (
              <div key={a.id} className={`advc ${a.tone}${isOpen ? " open" : ""}`}>
                <button type="button" className="advc-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : a.id)}>
                  <Icon name={a.icon} />
                  <div style={{ flex: 1 }}>
                    <b>{a.title}</b>
                    <span>{a.short}</span>
                  </div>
                  <Icon name="chev" className={isOpen ? "chev up" : "chev"} />
                </button>
                {isOpen && (
                  <ul className="steps">
                    {a.steps.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                )}
                <DataBadge kind={a.fromForecast ? "estimate" : "guidance"} />
              </div>
            );
          })}
        </div>
        <p className="muted small-note">
          {t("Forecast-based advice uses simple rules on the live Open-Meteo forecast. It is general advice, not a recommendation for your specific field.")}
        </p>
      </div>
    </>
  );
}

export default AdvisoryPage;
