import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../api";
import DataBadge from "../components/ui/DataBadge";
import Icon from "../components/ui/Icon";
import Panel from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import {
  SCALES, droughtPeriods, fetchDroughtIndex, inRange, isUncertain, monthLabel, yearsOf,
} from "../lib/droughtIndex";
import PageHeader from "./PageHeader";

// Phase 3 Step 5: historical drought index (SPI) for Sindhanur Taluk.
// PROVISIONAL / EXPERIMENTAL: a statistical index of past rainfall, shown for
// review only. It is not a machine-learning prediction, not a forecast, and it
// feeds no alert, bell or Home widget.

const BANNER = "PROVISIONAL / EXPERIMENTAL — NOT VALIDATED FOR FARMER WARNINGS";
const W = 760, H = 270, PL = 40, PR = 92, PT = 16, PB = 30;
const LEVELS = [
  { v: -1, label: "−1 moderate" },
  { v: -1.5, label: "−1.5 severe" },
  { v: -2, label: "−2 extreme" },
];
const fmt = (v) => (v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2));

// Splits a series into polyline pieces at missing values (gaps stay gaps).
function segments(points) {
  const out = [];
  let cur = [];
  for (const p of points) {
    if (p == null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}

function SpiChart({ months, k, showCompanion, flagged, active, onActive, t, locale }) {
  const svgRef = useRef(null);
  const n = months.length;
  const values = months.flatMap((m) => [m.spi[k], showCompanion ? m.companion[k] : null]).filter((v) => v != null);
  const lim = Math.max(3, Math.ceil(Math.max(0, ...values.map(Math.abs))));
  const band = (W - PL - PR) / n;
  const X = (i) => PL + i * band;
  const Y = (v) => PT + ((lim - v) / (2 * lim)) * (H - PT - PB);
  const years = yearsOf(months);
  const step = years.length <= 12 ? 1 : years.length <= 25 ? 2 : 5;
  const firstIdx = new Map();
  months.forEach((m, i) => { if (!firstIdx.has(m.year)) firstIdx.set(m.year, i); });
  const flaggedSet = new Set(flagged.map((f) => f.year));
  // Consecutive flagged years share one band and one label (no overlapping text).
  const flagBands = [];
  months.forEach((m, i) => {
    if (!flaggedSet.has(m.year)) return;
    const last = flagBands[flagBands.length - 1];
    if (last && last.i + last.len === i) { last.len += 1; last.to = m.year; }
    else flagBands.push({ i, len: 1, from: m.year, to: m.year });
  });

  const pick = (clientX) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    const i = Math.floor((x - PL) / band);
    if (i >= 0 && i < n) onActive(i);
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight") { onActive(Math.min(n - 1, (active ?? -1) + 1)); e.preventDefault(); }
    if (e.key === "ArrowLeft") { onActive(Math.max(0, (active ?? n) - 1)); e.preventDefault(); }
  };
  const comp = segments(months.map((m, i) => (m.companion[k] == null ? null : `${X(i) + band / 2},${Y(m.companion[k])}`)));
  const cur = active != null ? months[active] : null;

  return (
    <div className="card chart-wrap spi-chart-wrap">
      <svg
        ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="wx-chart spi-chart" role="img" tabIndex={0}
        aria-label={t("SPI-{k} history, {from} to {to}. Use left and right arrow keys to read each month.", {
          k, from: monthLabel(months[0].month, locale), to: monthLabel(months[n - 1].month, locale),
        })}
        onMouseMove={(e) => pick(e.clientX)} onKeyDown={onKey}
      >
        <defs>
          <pattern id="spi-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--spi-flag)" strokeWidth="2" />
          </pattern>
        </defs>
        {/* suspect (flagged) years: hatched background, values kept as they are */}
        {flagBands.map((b) => (
          <g key={`f${b.from}`}>
            <rect x={X(b.i)} y={PT} width={b.len * band} height={H - PT - PB} fill="url(#spi-hatch)" opacity="0.55" />
            <text x={X(b.i) + (b.len * band) / 2} y={PT - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--ink)">
              ⚑ {b.from === b.to ? b.from : `${b.from}–${String(b.to).slice(2)}`}
            </text>
          </g>
        ))}
        {/* grid + threshold lines */}
        {[lim, 0, -lim].map((v) => (
          <g key={`g${v}`}>
            <line x1={PL} x2={W - PR} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? "var(--muted)" : "var(--line)"} />
            <text x={PL - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{v > 0 ? `+${v}` : v}</text>
          </g>
        ))}
        {LEVELS.map((l) => (
          <g key={l.v}>
            <line x1={PL} x2={W - PR} y1={Y(l.v)} y2={Y(l.v)} stroke="var(--muted)" strokeDasharray="4 4" opacity="0.7" />
            <text x={W - PR + 6} y={Y(l.v) + 4} fontSize="10.5" fill="var(--muted)">{t(l.label)}</text>
          </g>
        ))}
        {/* SPI bars from zero: dry below, wet above; missing months are simply absent */}
        {months.map((m, i) => {
          const v = m.spi[k];
          if (v == null) return null;
          const y0 = Y(0), y1 = Y(v);
          return (
            <rect key={m.month} x={X(i) + (band > 3 ? 0.5 : 0)} width={Math.max(0.8, band - (band > 3 ? 1 : 0))}
              y={Math.min(y0, y1)} height={Math.max(0.8, Math.abs(y1 - y0))}
              className={v < 0 ? "spi-dry" : "spi-wet"} opacity={active === i ? 1 : 0.9} />
          );
        })}
        {showCompanion && comp.map((seg, j) => (
          <polyline key={j} points={seg.join(" ")} fill="none" stroke="var(--ink)" strokeOpacity="0.55" strokeWidth="1.25" />
        ))}
        {/* year ticks */}
        {[...firstIdx].filter(([y]) => (y - years[0]) % step === 0).map(([y, i]) => (
          <text key={`y${y}`} x={X(i)} y={H - 10} fontSize="11" fill="var(--muted)">{y}</text>
        ))}
        {cur && (
          <g pointerEvents="none">
            <line x1={X(active) + band / 2} x2={X(active) + band / 2} y1={PT} y2={H - PB} stroke="var(--ink)" strokeWidth="1" />
            {cur.spi[k] != null && <circle cx={X(active) + band / 2} cy={Y(cur.spi[k])} r="4" fill="var(--card)" stroke="var(--ink)" strokeWidth="2" />}
          </g>
        )}
      </svg>
    </div>
  );
}

function MonthReadout({ m, k, t, locale }) {
  if (!m) return <p className="muted spi-readout">{t("Point at the chart (or use the arrow keys) to read a month.")}</p>;
  const cat = m.category[k];
  return (
    <div className="spi-readout" aria-live="polite">
      <strong>{monthLabel(m.month, locale)}</strong>
      <span>SPI-{k}: <b>{fmt(m.spi[k])}</b>{cat ? ` · ${t(cat)}` : ` · ${t("not calculated")}`}</span>
      <span>{t("3x3 comparison")}: {fmt(m.companion[k])}</span>
      {isUncertain(m, k) && <span className="spi-tag warn">{t("Uncertain: series disagree")}</span>}
      {m.suspect && <span className="spi-tag flag">⚑ {t("Window includes a flagged year")}</span>}
      <span>{t("Monthly rain")}: {m.rain == null ? "—" : `${m.rain.toFixed(1)} mm`}</span>
    </div>
  );
}

function DroughtPage() {
  const { token, expireSession } = useAuth();
  const { t, locale } = useLanguage();
  const [state, setState] = useState({ status: "loading", data: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  const [k, setK] = useState(3);
  const [range, setRange] = useState(null); // [fromYear, toYear]; null = all years
  const [showCompanion, setShowCompanion] = useState(true);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchDroughtIndex(token, controller.signal)
      .then((data) => setState({ status: "ready", data, error: "" }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          expireSession();
          return;
        }
        setState({ status: "error", data: null, error: err.message || "" });
      });
    return () => controller.abort();
  }, [attempt, token, expireSession]);

  const retry = useCallback(() => {
    setState({ status: "loading", data: null, error: "" });
    setAttempt((n) => n + 1);
  }, []);

  const data = state.data;
  const years = useMemo(() => (data ? yearsOf(data.series) : []), [data]);
  const [from, to] = range || (years.length ? [years[0], years[years.length - 1]] : [0, 0]);
  const months = useMemo(() => (data ? inRange(data.series, from, to) : []), [data, from, to]);
  const periods = useMemo(() => droughtPeriods(months, k), [months, k]);
  const hasValues = months.some((m) => m.spi[k] != null);
  const missing = months.filter((m) => m.spi[k] == null).length;

  const setFrom = (y) => { setActive(null); setRange([y, Math.max(y, to)]); };
  const setTo = (y) => { setActive(null); setRange([Math.min(from, y), y]); };
  const preset = (n) => { setActive(null); setRange(n ? [Math.max(years[0], years[years.length - 1] - n + 1), years[years.length - 1]] : null); };

  return (
    <>
      <PageHeader title={t("Drought Index (SPI)")} subtitle={t("Historical rainfall index for Sindhanur Taluk")} />
      <div className="work">
        <div className="spi-banner" role="note">
          <Icon name="alert" />
          <div>
            <strong>{t(BANNER)}</strong>
            <p>
              {t("This is a statistical index (SPI) calculated from past rainfall. It is not a machine-learning prediction and not a forecast. Do not use it to make farm decisions or as a drought warning.")}
            </p>
          </div>
        </div>

        {state.status === "loading" && (
          <Panel icon="chart" title={t("SPI history")}>
            <p className="muted widget-msg" role="status">{t("Loading drought index for Sindhanur…")}</p>
          </Panel>
        )}
        {state.status === "error" && (
          <Panel icon="chart" title={t("SPI history")}>
            <div className="widget-msg widget-err" role="alert">
              <p>
                {t("The drought index is not available right now.")}
                {state.error && state.error !== "The drought index is not available right now." && (
                  <span className="muted"> ({t(state.error)})</span>
                )}
              </p>
              <button type="button" className="btn ghost" onClick={retry}>{t("Retry")}</button>
            </div>
          </Panel>
        )}

        {data && (
          <>
            <Panel
              icon="chart"
              title={t("SPI history")}
              badge={<DataBadge kind="experimental" source="IMD" title={t(BANNER)} />}
              action={
                <div className="tabs" role="group" aria-label={t("SPI time scale")}>
                  {SCALES.map((s) => (
                    <button key={s} type="button" aria-pressed={k === s} onClick={() => setK(s)}>
                      SPI-{s}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="spi-controls">
                <label>
                  {t("From")}{" "}
                  <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </label>
                <label>
                  {t("To")}{" "}
                  <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </label>
                <div className="tabs" role="group" aria-label={t("Date range")}>
                  <button type="button" aria-pressed={range == null} onClick={() => preset(0)}>{t("All years")}</button>
                  <button type="button" aria-pressed={range != null && to === years[years.length - 1] && from === to - 9} onClick={() => preset(10)}>{t("Last 10 years")}</button>
                </div>
                <label className="spi-check">
                  <input type="checkbox" checked={showCompanion} onChange={(e) => setShowCompanion(e.target.checked)} />
                  {t("Show 3x3 comparison")}
                </label>
              </div>

              <p className="muted spi-sub">
                {t("SPI-{k} for {from} – {to}. Below 0 = drier than the 1991–2020 normal; −1 or lower = drought category.", {
                  k, from: monthLabel(months[0]?.month || data.coverage.firstMonth, locale),
                  to: monthLabel(months[months.length - 1]?.month || data.coverage.lastMonth, locale),
                })}
              </p>

              {hasValues ? (
                <SpiChart months={months} k={k} showCompanion={showCompanion} flagged={data.flaggedYears}
                  active={active} onActive={setActive} t={t} locale={locale} />
              ) : (
                <p className="widget-msg muted">{t("No SPI-{k} values in this date range.", { k })}</p>
              )}

              <ul className="spi-legend" aria-label={t("Legend")}>
                <li><span className="sw spi-dry" />{t("Drier than normal (Sindhanur grid cell)")}</li>
                <li><span className="sw spi-wet" />{t("Wetter than normal (Sindhanur grid cell)")}</li>
                {showCompanion && <li><span className="sw line" />{t("3x3 comparison series")}</li>}
                <li><span className="sw hatch" />⚑ {t("Flagged year (suspicious rainfall, values kept)")}</li>
              </ul>
              {hasValues && <MonthReadout m={active != null ? months[active] : null} k={k} t={t} locale={locale} />}
              {missing > 0 && (
                <p className="muted spi-sub">
                  {t("{n} months in this range have no SPI-{k} value and are left as gaps (not filled in).", { n: missing, k })}
                </p>
              )}

              <details className="spi-table">
                <summary>{t("Show values as a table")}</summary>
                <div className="spi-table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{t("Month")}</th><th>SPI-{k}</th><th>{t("Category")}</th>
                        <th>{t("3x3 comparison")}</th><th>{t("Agreement")}</th><th>{t("Rain (mm)")}</th><th>{t("Notes")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {months.map((m) => (
                        <tr key={m.month} className={m.suspect ? "suspect" : undefined}>
                          <td>{m.month}{m.suspect ? " ⚑" : ""}</td>
                          <td>{fmt(m.spi[k])}</td>
                          <td>{m.category[k] ? t(m.category[k]) : "—"}</td>
                          <td>{fmt(m.companion[k])}</td>
                          <td>{isUncertain(m, k) ? t("Uncertain") : m.agreement[k] === "agree" ? t("Agree") : "—"}</td>
                          <td>{m.rain == null ? "—" : m.rain.toFixed(1)}</td>
                          <td className="muted">{m.notes || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </Panel>

            <div className="g2 g2-auto">
              <Panel icon="drop" title={t("Dry periods in this range (SPI-{k} ≤ −1)", { k })} badge={<DataBadge kind="experimental" />}>
                {periods.length === 0 ? (
                  <p className="muted widget-msg">{t("No months at or below −1 in this range.")}</p>
                ) : (
                  <ul className="spi-periods">
                    {periods.map((p) => (
                      <li key={p.start}>
                        <strong>
                          {monthLabel(p.start, locale)}
                          {p.end !== p.start && ` – ${monthLabel(p.end, locale)}`}
                        </strong>
                        <span>
                          {p.months === 1 ? t("1 month") : t("{n} months", { n: p.months })} · {t("lowest")} {fmt(p.min)} ({t(p.category)})
                        </span>
                        {p.uncertain && <span className="spi-tag warn">{t("Uncertain: series disagree")}</span>}
                        {p.suspect && <span className="spi-tag flag">⚑ {t("Includes a flagged year")}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted spi-sub">{t("Past rainfall only. These are not official drought declarations.")}</p>
              </Panel>

              <Panel icon="info" title={t("Data and coverage")}>
                <dl className="spi-meta">
                  <dt>{t("Location")}</dt><dd>{data.location.taluk}, {data.location.district}, {data.location.state}</dd>
                  <dt>{t("Rainfall dataset")}</dt><dd>{data.dataset.name}</dd>
                  <dt>{t("Source")}</dt><dd>{data.dataset.source} · {data.dataset.citation}</dd>
                  <dt>{t("Series used")}</dt><dd>{data.dataset.primarySeries}</dd>
                  <dt>{t("Comparison")}</dt><dd>{data.dataset.companionSeries}</dd>
                  <dt>{t("Normal period")}</dt><dd>{data.dataset.baseline}</dd>
                  <dt>{t("Coverage")}</dt>
                  <dd>{monthLabel(data.coverage.firstMonth, locale)} – {monthLabel(data.coverage.lastMonth, locale)}</dd>
                  <dt>{t("Last observation")}</dt><dd>{data.coverage.lastObservationDate || "—"}</dd>
                  <dt>{t("Method")}</dt><dd>{data.method}</dd>
                </dl>
              </Panel>
            </div>

            <Panel icon="alert" title={t("Data quality warnings")} badge={<DataBadge kind="experimental" />}>
              {data.flaggedYears.length > 0 && (
                <ul className="spi-flags">
                  {data.flaggedYears.map((f) => (
                    <li key={f.year}><strong>⚑ {f.year}</strong> <span className="muted">{f.reason}</span></li>
                  ))}
                </ul>
              )}
              <ul className="spi-warnings">
                {data.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </>
  );
}

export default DroughtPage;
