import { useState } from "react";
import { useLanguage } from "../../i18n/LanguageContext";
import { formatDate, formatINR, parseISODate, showNewest } from "../../lib/format";

const W = 720, H = 220, LEFT = 70, RIGHT = 20, TOP = 18, BOTTOM = 30;

// The farmer's own price notes over time. Dots are joined only when one market
// is chosen, because a line between two markets would not be a trend.
function PriceNotesChart({ notes, unit }) {
  const { t, locale } = useLanguage();
  const [market, setMarket] = useState("");
  const markets = [...new Set(notes.map((n) => n.market))].sort();
  const chosen = markets.includes(market) ? market : "";
  const shown = notes.filter((n) => !chosen || n.market === chosen).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const days = new Set(shown.map((n) => n.date)).size;
  const day = (iso) => formatDate(parseISODate(iso), locale, { day: "numeric", month: "short", year: "2-digit" });

  const times = shown.map((n) => Date.parse(n.date));
  const prices = shown.map((n) => n.price);
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const pad = (high - low || high) * 0.15;
  const x = (time) => LEFT + ((time - t0) / (t1 - t0 || 1)) * (W - LEFT - RIGHT);
  const y = (price) => H - BOTTOM - ((price - (low - pad)) / (high - low + 2 * pad)) * (H - TOP - BOTTOM);

  return (
    <>
      {markets.length > 1 && (
        <label className="field history-filter">
          <span>{t("Market or buyer")}</span>
          <select value={chosen} onChange={(e) => setMarket(e.target.value)}>
            <option value="">{t("All")}</option>
            {markets.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      )}
      {days < 2 ? <p className="stage-text">{t("Save prices from two different days to see a chart.")}</p> : (
        <div className="card chart-wrap" ref={showNewest}>
          <svg viewBox={`0 0 ${W} ${H}`} className="wx-chart price-chart" role="img"
            aria-label={t("Your price notes from {from} to {to}. The list below has every value.", { from: day(shown[0].date), to: day(shown.at(-1).date) })}>
            {[...new Set([low, high])].map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="grid-line" />
                <text x={LEFT - 8} y={y(v) + 4} textAnchor="end">{formatINR(v)}</text>
              </g>
            ))}
            <text x={LEFT} y={H - 8}>{day(shown[0].date)}</text>
            <text x={W - RIGHT} y={H - 8} textAnchor="end">{day(shown.at(-1).date)}</text>
            {(chosen || markets.length === 1) && (
              <polyline points={shown.map((n) => `${x(Date.parse(n.date))},${y(n.price)}`).join(" ")} className="trend" />
            )}
            {shown.map((n) => (
              <circle key={n.id} cx={x(Date.parse(n.date))} cy={y(n.price)} r="6" className="dot">
                <title>{`${day(n.date)} · ${n.market} · ${formatINR(n.price)} (${unit})`}</title>
              </circle>
            ))}
          </svg>
        </div>
      )}
      <p className="muted small-note">{t("Only the prices you wrote down. The scale does not start at zero. Not official market data.")}</p>
    </>
  );
}

export default PriceNotesChart;
