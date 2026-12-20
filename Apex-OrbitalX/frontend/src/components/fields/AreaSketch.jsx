import { useLanguage } from "../../i18n/LanguageContext";
import { distanceKm, offsetKm } from "../../lib/place";

const SIZE = 320;
const C = SIZE / 2;
const R = 140;
const RANGES = [2, 5, 10, 25, 50];

// The farmer's saved places around Sindhanur town, drawn to scale. It is a
// plain sketch: no map picture is downloaded and no place is sent anywhere.
// points: [{ id, label, place }]
function AreaSketch({ points, empty }) {
  const { t, locale } = useLanguage();
  const farthest = Math.max(0, ...points.map((p) => distanceKm(p.place)));
  const range = points.length ? RANGES.find((r) => r >= farthest) ?? RANGES[RANGES.length - 1] : 25;
  const km = (n) => `${n.toLocaleString(locale, { maximumFractionDigits: 1 })} km`;

  return (
    <div className="area-sketch">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img"
        aria-label={points.length ? t("Sketch of your saved places around Sindhanur town") : empty}>
        {[1, 0.5].map((part) => (
          <g key={part}>
            <circle cx={C} cy={C} r={R * part} className="ring" />
            <text x={C + 4} y={C + R * part - 5}>{km(range * part)}</text>
          </g>
        ))}
        <path d={`M${C} ${C - R}V${C + R}M${C - R} ${C}H${C + R}`} className="ring" />
        <text x={C} y={13} textAnchor="middle" className="north">{t("North")}</text>
        <rect x={C - 5} y={C - 5} width="10" height="10" className="town" />
        <text x={C + 9} y={C - 7} className="north">{t("Sindhanur")}</text>
        {points.map((p, i) => {
          const { east, north } = offsetKm(p.place);
          const x = C + (east / range) * R;
          const y = C - (north / range) * R;
          return (
            <g key={p.id} className="spot">
              <circle cx={x} cy={y} r="11" />
              <text x={x} y={y + 4} textAnchor="middle">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      <div>
        {points.length === 0 ? <p className="stage-text">{empty}</p> : (
          <ol className="sketch-list">
            {points.map((p, i) => (
              <li key={p.id}><b>{i + 1}. {p.label}</b> <span className="muted">{km(distanceKm(p.place))}</span></li>
            ))}
          </ol>
        )}
        <p className="muted small-note">{t("A simple sketch with distances from Sindhanur town. It is not a survey map.")}</p>
      </div>
    </div>
  );
}

export default AreaSketch;
