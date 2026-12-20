import { useLanguage } from "../../i18n/LanguageContext";

// Says where a number comes from, so simulated or estimated data is never
// mistaken for real observations.
//   live      - real data from a named source (e.g. Open-Meteo)
//   estimate  - calculated by Apex OrbitalX from real data
//   area      - modelled estimate for the area around Sindhanur, not a field test
//   guidance  - general reference information, not specific to the farm
//   simulated - made-up illustration, NOT real data
//   demo      - example values that only show how a screen will look
//   input     - numbers the farmer typed in
//   history   - recorded past data from a named source, not a forecast
//   experimental - provisional analysis, NOT validated (e.g. the SPI drought index)
const LABELS = {
  live: "LIVE",
  estimate: "ESTIMATE",
  area: "AREA ESTIMATE, NOT YOUR FIELD",
  guidance: "GENERAL GUIDANCE",
  simulated: "SIMULATED",
  demo: "DEMONSTRATION DATA",
  input: "YOUR INPUT",
  history: "PAST DATA",
  experimental: "PROVISIONAL / EXPERIMENTAL",
};

function DataBadge({ kind, source, title }) {
  const { t } = useLanguage();
  const text = t(LABELS[kind] || kind) + (source ? ` · ${source}` : "");
  return (
    <span className={`data-badge ${kind}`} title={title}>
      {text}
    </span>
  );
}

export default DataBadge;
