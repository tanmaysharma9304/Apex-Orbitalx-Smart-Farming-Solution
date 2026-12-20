import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { fetchDroughtIndex } from "../../lib/droughtIndex";
import { formatMm, monthName, showNewest } from "../../lib/format";
import { SEASONS, averageOf, compareYears, seasonTotals } from "../../lib/rainHistory";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";

const W = 720, H = 230, LEFT = 44, BOTTOM = 26, TOP = 12;

// Season totals as bars, one per year. Missing years stay empty and doubtful
// years are lighter. The dashed line is the average.
function RainBars({ totals, average, active, onActive, label }) {
  const { t } = useLanguage();
  const max = Math.max(1, ...totals.map((y) => y.total ?? 0));
  const step = [10, 20, 50, 100, 200, 500].find((s) => max / s <= 4) ?? 1000;
  const top = Math.ceil(max / step) * step;
  const band = (W - LEFT) / totals.length;
  const y = (v) => H - BOTTOM - (v / top) * (H - BOTTOM - TOP);
  const every = Math.ceil(totals.length / 9);

  const onPointer = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((((e.clientX - box.left) / box.width) * W - LEFT) / band);
    if (totals[i]) onActive(i);
  };
  const onKeyDown = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    onActive(Math.max(0, Math.min(totals.length - 1, active + move)));
  };

  return (
    <>
      <div className="card chart-wrap" ref={showNewest}>
        <svg viewBox={`0 0 ${W} ${H}`} className="wx-chart rain-bars" role="img" tabIndex={0} aria-label={label}
          onPointerMove={onPointer} onPointerDown={onPointer} onKeyDown={onKeyDown}>
          {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className="grid-line" />
              <text x={LEFT - 6} y={y(v) + 4} textAnchor="end">{v}</text>
            </g>
          ))}
          {totals.map((d, i) => (
            <g key={d.year}>
              {d.total != null && (
                <rect x={LEFT + i * band + 1.5} width={Math.max(2, band - 3)} y={y(d.total)} height={H - BOTTOM - y(d.total)} rx="2"
                  className={`rain-bar${d.suspect ? " suspect" : ""}${i === active ? " active" : ""}`} />
              )}
              {i % every === 0 && <text x={LEFT + (i + 0.5) * band} y={H - 8} textAnchor="middle">{d.year}</text>}
            </g>
          ))}
          {average && <line x1={LEFT} x2={W} y1={y(average.mean)} y2={y(average.mean)} className="mean-line" />}
        </svg>
      </div>
      <p className="muted small-note chart-key">
        <span><i className="key-bar" />{t("Rain in the season (mm)")}</span>
        <span><i className="key-mean" />{t("Average")}</span>
        <span><i className="key-bar suspect" />{t("Doubtful record")}</span>
      </p>
    </>
  );
}

// Past rain by season, and two years month by month. Uses the same recorded
// rainfall as the drought index page; only the adding up is done here.
function RainHistoryPanel() {
  const { token, expireSession } = useAuth();
  const { t, locale } = useLanguage();
  const [state, setState] = useState({ status: "loading", series: null });
  const [attempt, setAttempt] = useState(0);
  const [season, setSeason] = useState("monsoon");
  const [activeYear, setActiveYear] = useState(null);
  const [pair, setPair] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchDroughtIndex(token, controller.signal)
      .then((data) => setState({ status: "ready", series: data.series }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) expireSession();
        else setState({ status: "error", series: null });
      });
    return () => controller.abort();
  }, [attempt, token, expireSession]);
  const retry = useCallback(() => {
    setState({ status: "loading", series: null });
    setAttempt((n) => n + 1);
  }, []);

  const { status, series } = state;
  const totals = useMemo(() => (series ? seasonTotals(series, season) : []), [series, season]);

  if (status !== "ready") {
    return (
      <Panel icon="drop" title={t("Rain in past seasons")}>
        {status === "loading" ? <p className="muted widget-msg" role="status">{t("Loading…")}</p> : (
          <div className="widget-msg widget-err" role="alert">
            <p>{t("The rain history is not available right now.")}</p>
            <button type="button" className="btn ghost" onClick={retry}>{t("Retry")}</button>
          </div>
        )}
      </Panel>
    );
  }

  const average = averageOf(totals);
  const years = totals.map((y) => y.year);
  const active = activeYear == null ? totals.length - 1 : years.indexOf(activeYear);
  const shown = totals[active];
  const [a, b] = pair ?? [years.at(-2) ?? years[0], years.at(-1)];
  const yearSelect = (id, label, value, onChange) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );

  return (
    <Panel icon="drop" title={t("Rain in past seasons")} badge={<DataBadge kind="history" source="IMD" />}>
      <div className="tabs" role="group" aria-label={t("Season")}>
        {SEASONS.map((s) => (
          <button key={s.id} type="button" aria-pressed={season === s.id} onClick={() => setSeason(s.id)}>{t(s.label)}</button>
        ))}
      </div>
      <p className="stage-text rain-read" aria-live="polite">
        <b>{shown.year}: {shown.total == null ? t("No complete record") : formatMm(shown.total)}</b>
        {shown.suspect && ` (${t("Doubtful record")})`}
        {average && ` · ${t("Average of {n} years: {mm}", { n: average.years, mm: formatMm(average.mean) })}`}
      </p>
      <RainBars totals={totals} average={average} active={active} onActive={(i) => setActiveYear(years[i])}
        label={t("{season}: rain in each year. Use the left and right arrow keys.", { season: t(SEASONS.find((s) => s.id === season).label) })} />

      <h4 className="soon-h">{t("Compare two years")}</h4>
      <div className="g2 form-grid">
        {yearSelect("rh_a", t("First year"), a, (v) => setPair([v, b]))}
        {yearSelect("rh_b", t("Second year"), b, (v) => setPair([a, v]))}
      </div>
      <table className="rain-table">
        <thead><tr><th scope="col">{t("Month")}</th><th scope="col">{a}</th><th scope="col">{b}</th></tr></thead>
        <tbody>
          {compareYears(series, a, b).map((m) => (
            <tr key={m.month}><th scope="row">{monthName(m.month, locale)}</th><td>{formatMm(m.a)}</td><td>{formatMm(m.b)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="muted small-note">
        {t("Recorded rain for the Sindhanur area from India Meteorological Department gridded data, not from a gauge in your field. Past data, not a forecast.")}
      </p>
    </Panel>
  );
}

export default RainHistoryPanel;
