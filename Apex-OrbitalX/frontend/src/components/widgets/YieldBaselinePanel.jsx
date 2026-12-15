import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { AREA_UNITS, fetchYieldBaseline, parseArea } from "../../lib/yieldBaseline";
import Panel from "../ui/Panel";

// Historical-average yield of Raichur DISTRICT and what it would mean for the
// farmer's land. Plain averages of past years: not a prediction, not a
// forecast, not Sindhanur-specific. Crops without records show no numbers.
// Two separate blocks: the estimate for this land, and the recorded past yields.
function YieldBaselinePanel() {
  const { token, expireSession } = useAuth();
  const { t, locale } = useLanguage();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [cropId, setCropId] = useState("paddy");
  const [seasonName, setSeasonName] = useState("");
  const [area, setArea] = useState("");
  const [unit, setUnit] = useState("acres");
  const [submitted, setSubmitted] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calcFailed, setCalcFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(null); // the running calculation, so a newer one replaces it
  const areaInput = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchYieldBaseline(token, { signal: controller.signal })
      .then((d) => { setData(d); setStatus("ready"); })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) expireSession();
        else setStatus("error");
      });
    return () => { controller.abort(); request.current?.abort(); };
  }, [attempt, token, expireSession]);

  const retry = useCallback(() => { setStatus("loading"); setAttempt((n) => n + 1); }, []);

  // A changed area or unit makes the old totals wrong, so they disappear.
  const resetResult = () => {
    request.current?.abort();
    setCalculating(false);
    setCalcFailed(false);
    setData((d) => d && { ...d, area: null });
  };

  const { value, error } = parseArea(area);
  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (error) { areaInput.current?.focus(); return; }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setCalculating(true);
    setCalcFailed(false);
    fetchYieldBaseline(token, { area: value, unit, signal: controller.signal })
      .then((d) => { setData(d); setCalculating(false); })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) { expireSession(); return; }
        setCalculating(false);
        setCalcFailed(true);
      });
  };

  // Very small plots keep 2 significant digits, so a real amount never reads as "0.00".
  const fmt = (n, digits = { minimumFractionDigits: 2, maximumFractionDigits: 2 }) =>
    n.toLocaleString(locale, n > 0 && n < 0.1 ? { maximumSignificantDigits: 2 } : digits);
  const crop = data?.crops.find((c) => c.id === cropId);
  const season = crop?.seasons.find((s) => s.season === seasonName) || crop?.seasons.find((s) => s.statistics) || crop?.seasons[0];
  const stats = crop?.available ? season?.statistics : null;
  const production = data?.area ? season?.production : null;
  const card = (label, value, unitText, hint, main = false) => (
    <div className={`card result-card${main ? " main" : ""}`}>
      <div className="yield-card-label">{label}</div>
      <b>{value} {unitText && <span className="yield-unit">{unitText}</span>}</b>
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
  const perHectare = (text) => `${text} ${t(data.yieldUnit)}`;

  return (
    <Panel icon="chart" title={t("Historical yield (district average)")} className="yield-panel">
      {status === "loading" && <p className="muted widget-msg" role="status">{t("Loading historical yields…")}</p>}
      {status === "error" && (
        <div className="widget-msg widget-err" role="alert">
          <p>{t("The historical yield data is not available right now.")}</p>
          <button type="button" className="btn ghost" onClick={retry}>{t("Retry")}</button>
        </div>
      )}
      {status === "ready" && crop && (
        <>
          {season && (
            <div className="yield-label" role="note">
              <strong>{t(data.label)}</strong>
              <span>{t(data.method)}</span>
            </div>
          )}
          <form className="g2 form-grid" onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="yb_crop">{t("Crop")}</label>
              <select id="yb_crop" value={cropId} onChange={(e) => setCropId(e.target.value)}>
                {data.crops.map((c) => (
                  <option key={c.id} value={c.id}>{c.available ? t(c.name) : `${t(c.name)} (${t("not available")})`}</option>
                ))}
              </select>
            </div>
            {season && (
              <>
                <div className="field">
                  <label htmlFor="yb_season">{t("Season")}</label>
                  <select id="yb_season" value={season.season} onChange={(e) => setSeasonName(e.target.value)}>
                    {crop.seasons.map((s) => <option key={s.season} value={s.season}>{t(s.season)}</option>)}
                  </select>
                </div>
                {stats && (
                  <>
                    <div className="field">
                      <label htmlFor="yb_area">{t("Land area")}</label>
                      <input
                        id="yb_area" ref={areaInput} type="text" inputMode="decimal" autoComplete="off" value={area}
                        aria-invalid={submitted && !!error} aria-describedby={submitted && error ? "yb_area_err" : undefined}
                        onChange={(e) => { setArea(e.target.value); resetResult(); }}
                      />
                      {submitted && error && (
                        <small id="yb_area_err" className="form-error">
                          {error === "required" ? t("Enter your land area.") : t("Enter a number above 0, up to 10,000. Example: 2.5")}
                        </small>
                      )}
                    </div>
                    <div className="field">
                      <label htmlFor="yb_unit">{t("Unit")}</label>
                      <select id="yb_unit" value={unit} onChange={(e) => { setUnit(e.target.value); resetResult(); }}>
                        {AREA_UNITS.map((u) => <option key={u} value={u}>{t(u)}</option>)}
                      </select>
                    </div>
                    <div className="yield-submit">
                      <button type="submit" className="btn" disabled={calculating}>{t("Calculate")}</button>
                    </div>
                  </>
                )}
              </>
            )}
          </form>

          {!season && (
            <div className="widget-msg yield-none" role="status">
              <strong>{t("Historical data unavailable")}</strong>
              <p>{t("Our Raichur dataset has no usable records for {crop}, so no estimate is shown. We never use another crop's figures instead.", { crop: t(crop.name) })}</p>
              <p className="muted">{t("For advice on this crop, ask your Raitha Samparka Kendra.")}</p>
            </div>
          )}
          {season && !stats && (
            <div className="widget-msg yield-none" role="status">
              <strong>{t("Not enough records for this season")}</strong>
              <p>{t("Years of records")}: {season.observations} ({season.firstYear}{season.observations > 1 && ` – ${season.lastYear}`})</p>
              <p className="muted">{t("At least 3 years are needed, so no average or estimate is shown.")}</p>
            </div>
          )}
          {stats && (
            <>
              <div aria-live="polite">
                {calcFailed && <p className="form-error">{t("The estimate could not be calculated. Please try again.")}</p>}
                {production && (
                  <div className="yield-total">
                    <h4>{t("Indicative Production Estimate")}</h4>
                    <p className="yield-basis">{t("Based on Raichur district historical averages — not Sindhanur-specific.")}</p>
                    <p className="yield-land">
                      {t("Your land")}: <strong>{fmt(data.area.value, { maximumFractionDigits: 6 })} {t(data.area.unit)}</strong>
                      {data.area.unit === "acres" && (
                        <>
                          {" = "}<strong>{fmt(data.area.hectares, { maximumFractionDigits: 4 })} {t("hectares")}</strong>{" "}
                          <small className="muted">({t("1 acre = 0.404685642 hectares")})</small>
                        </>
                      )}
                    </p>
                    <div className="g2 result-grid">
                      {card(t("At the average (mean) yield"), fmt(production.atMean), t(data.productionUnit), perHectare(fmt(stats.mean)), true)}
                      {card(t("At the middle (median) yield"), fmt(production.atMedian), t(data.productionUnit), perHectare(fmt(stats.median)))}
                      {card(t("At the lowest to highest yield"), `${fmt(production.atMin)} – ${fmt(production.atMax)}`, t(data.productionUnit),
                        perHectare(`${fmt(stats.min)} – ${fmt(stats.max)}`))}
                    </div>
                    <p className="yield-how">{t("This is your land area multiplied by past district yields. It is not a forecast of your next harvest.")}</p>
                  </div>
                )}
              </div>
              <div className="yield-stats">
                <h4>{t("Past yields recorded in Raichur district")}</h4>
                <p className="muted yield-sub">{t(crop.name)} · {t(season.season)}</p>
                <div className="g2 result-grid">
                  {card(t("Average yield (mean)"), fmt(stats.mean), t(data.yieldUnit), t("All years count equally"))}
                  {card(t("Middle yield (median)"), fmt(stats.median), t(data.yieldUnit), t("As many years above it as below it"))}
                  {card(t("Lowest to highest year"), `${fmt(stats.min)} – ${fmt(stats.max)}`, t(data.yieldUnit))}
                  {card(t("Years of records"), season.observations, "", `${season.firstYear} – ${season.lastYear}`)}
                </div>
                {season.years.length > 0 && <p className="muted yield-years">{t("Years covered")}: {season.years.join(", ")}</p>}
                {season.yearsWithoutData.length > 0 && (
                  <p className="muted yield-years">{t("Years without records (not filled in)")}: {season.yearsWithoutData.join(", ")}</p>
                )}
              </div>
              <div className="yield-notes">
                <h4>{t("Please keep in mind")}</h4>
                <ul>{season.notes.map((n) => <li key={n}>{t(n)}</li>)}</ul>
              </div>
            </>
          )}
          {season && (
            <p className="muted small-note">
              {t("Source")}: {t(data.source.attribution)}. {t(data.source.reusePermission)}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

export default YieldBaselinePanel;
