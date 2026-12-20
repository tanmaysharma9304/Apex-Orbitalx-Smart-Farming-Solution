import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { RESOURCE_QUESTIONS, startOf } from "../../lib/farm";
import { formatINR, monthYear } from "../../lib/format";
import { distanceKm } from "../../lib/place";
import Icon from "../ui/Icon";

// The farmer's answers as small tiles.
function FarmFacts({ farm }) {
  const { t, locale } = useLanguage();
  const [now] = useState(() => new Date());
  const tiles = [
    ["pin", "Location", t("{km} km from Sindhanur town", { km: distanceKm(farm.place).toLocaleString(locale, { maximumFractionDigits: 1 }) })],
    ["layers", "Land", t("{n} acres", { n: farm.acres.toLocaleString(locale) })],
    ["clock", "Time", t("{n} months", { n: farm.months })],
    ["cal", "Start month", monthYear(startOf(farm, now), locale)],
    ...RESOURCE_QUESTIONS.map((q) => [q.icon, q.label, t(q.options.find(([v]) => v === farm[q.id])[1])]),
    ["bag", "Fertilizer", t("{n} kg", { n: farm.fertilizer.toLocaleString("en-IN") })],
    ["coins", "Money", formatINR(farm.money)],
  ];
  return (
    <dl className="farm-facts">
      {tiles.map(([icon, label, value]) => (
        <div key={label}><Icon name={icon} /><dt>{t(label)}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

export default FarmFacts;
