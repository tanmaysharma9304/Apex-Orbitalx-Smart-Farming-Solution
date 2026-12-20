import { useState } from "react";
import DataBadge from "../components/ui/DataBadge";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import WeatherForecastPanel from "../components/widgets/WeatherForecastPanel";
import WidgetStatus from "../components/widgets/WidgetStatus";
import { useForecast } from "../context/ForecastContext";
import { usePreferences } from "../context/PreferencesContext";
import { useLanguage } from "../i18n/LanguageContext";
import { dayLabel } from "../lib/format";
import PageHeader from "./PageHeader";

const LAYERS = {
  Temp: { pick: (d) => d.tMax, unit: (u) => (u === "F" ? "°F" : "°C"), show: (v, u) => (u === "F" ? v * 9 / 5 + 32 : v) },
  Rain: { pick: (d) => d.rain, unit: () => " mm", show: (v) => v },
  Wind: { pick: (d) => d.windMax, unit: () => " km/h", show: (v) => v },
};
const W = 640, H = 220, P = 34;

// Original "Forecast chart" (Temp / Rain / Wind) drawn from the LIVE 16-day
// Open-Meteo forecast. The original's "30-day outlook" is not shown:
// the forecast only goes 16 days ahead.
function ForecastChart({ days, layer, units, locale, selected, onSelect }) {
  const L = LAYERS[layer];
  const points = days.map((d, i) => ({ i, v: L.pick(d) })).filter((p) => p.v != null);
  if (points.length < 2) return null;
  const vals = points.map((p) => p.v);
  const lo = layer === "Temp" ? Math.min(...vals) - 3 : 0;
  const hi = layer === "Temp" ? Math.max(...vals) + 3 : Math.max(1, Math.max(...vals) * 1.15);
  const X = (i) => P + (i * (W - 2 * P)) / (days.length - 1);
  const Y = (v) => H - 26 - ((v - lo) / (hi - lo)) * (H - 56);
  const fmt = (v) => Math.round(L.show(v, units) * (layer === "Rain" ? 10 : 1)) / (layer === "Rain" ? 10 : 1);

  return (
    <div className="card chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="wx-chart" role="img" aria-label={`${layer} forecast`}>
        {[0, 0.5, 1].map((f) => {
          const v = lo + (hi - lo) * f;
          return (
            <g key={f}>
              <line x1={P} x2={W - P} y1={Y(v)} y2={Y(v)} stroke="var(--line)" />
              <text x={P - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{Math.round(L.show(v, units))}</text>
            </g>
          );
        })}
        <polyline points={points.map((p) => `${X(p.i)},${Y(p.v)}`).join(" ")} fill="none" stroke="#2f6fe0" strokeWidth="3" strokeLinejoin="round" />
        {points.map((p) => (
          <g key={p.i} onClick={() => onSelect(p.i)} style={{ cursor: "pointer" }}>
            <circle cx={X(p.i)} cy={Y(p.v)} r={p.i === selected ? 7 : 4.5} fill={p.i === selected ? "#2f6fe0" : "var(--card)"} stroke="#2f6fe0" strokeWidth="2.5" />
            <text x={X(p.i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">{dayLabel(days[p.i].date, p.i, locale)}</text>
            <text x={X(p.i)} y={Y(p.v) - 12} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">
              {fmt(p.v)}{p.i === selected ? L.unit(units) : ""}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function WeatherPage({ onNavigate }) {
  const { status, data, error, retry } = useForecast();
  const { units } = usePreferences();
  const { t, locale } = useLanguage();
  const [layer, setLayer] = useState("Temp");
  const [selected, setSelected] = useState(0);

  return (
    <>
      <PageHeader title={t("Weather Forecast")} subtitle={t("16-day forecast for Sindhanur Taluk")} />
      <div className="work">
        <Panel
          icon="sat"
          title={t("Forecast chart")}
          badge={<DataBadge kind="live" source="Open-Meteo" />}
          action={
            <div className="tabs" role="group" aria-label={t("Chart layer")}>
              {Object.keys(LAYERS).map((k) => (
                <button key={k} type="button" aria-pressed={layer === k} onClick={() => setLayer(k)}>
                  {t({ Temp: "Max temperature", Rain: "Rain", Wind: "Wind" }[k])}
                </button>
              ))}
            </div>
          }
        >
          <WidgetStatus status={status} error={error} onRetry={retry}>
            {data && (
              <ForecastChart days={data.days} layer={layer} units={units} locale={locale} selected={selected} onSelect={setSelected} />
            )}
          </WidgetStatus>
        </Panel>
        <div className="g2 g2-auto">
          <WeatherForecastPanel />
          <Panel icon="check" title={t("What you can use now")}>
            <PageLinks ids={["hazards", "satellite", "history"]} onNavigate={onNavigate} />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default WeatherPage;
