import { useEffect, useState } from "react";
import { ApiError } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n/LanguageContext";
import { fetchAreaSoil } from "../../lib/areaSoil";
import DataBadge from "../ui/DataBadge";
import Panel from "../ui/Panel";

// The usual soil around Sindhanur. A pH from the farmer's own soil test
// (testedPh) always replaces the area estimate.
function AreaSoilPanel({ testedPh }) {
  const { token, expireSession } = useAuth();
  const { t, locale } = useLanguage();
  const [state, setState] = useState({ status: "loading", data: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchAreaSoil(token, controller.signal)
      .then((data) => setState({ status: "ready", data }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          expireSession();
          return;
        }
        setState({ status: "error", data: null });
      });
    return () => controller.abort();
  }, [token, expireSession, attempt]);

  const retry = () => {
    setState({ status: "loading", data: null });
    setAttempt((n) => n + 1);
  };
  const { status, data } = state;
  const num = (v) => v.toLocaleString(locale, { maximumFractionDigits: 1 });
  const percent = (v) => `${Math.round(v).toLocaleString(locale)}%`;

  return (
    <Panel icon="layers" title={t("Usual soil around Sindhanur")} badge={<DataBadge kind="area" />}>
      {status === "loading" && <p className="muted widget-msg" role="status">{t("Loading area soil…")}</p>}
      {status === "error" && (
        <div className="widget-msg widget-err" role="alert">
          <p>{t("The area soil estimate is not available right now.")}</p>
          <button type="button" className="btn ghost" onClick={retry}>{t("Retry")}</button>
        </div>
      )}
      {status === "ready" && (
        <>
          <div className="g2 form-grid">
            <div className="card soil-fact">
              <span>{t("Soil type")}</span>
              {data.texture && <b>{t(data.texture)}</b>}
              <small className="muted">
                {t("About {clay} clay, {sand} sand and {silt} silt", { clay: percent(data.clay.mean), sand: percent(data.sand.mean), silt: percent(data.silt.mean) })}
              </small>
            </div>
            <div className="card soil-fact">
              <span>pH</span>
              {testedPh != null ? (
                <>
                  <b>{num(testedPh)}</b>
                  <small className="muted">{t("From your Soil Health Card. It replaces the area estimate.")}</small>
                </>
              ) : (
                <>
                  <b>{t("About {value}", { value: num(data.ph.mean) })}</b>
                  <small className="muted">{t("Your field could be anywhere from {low} to {high}", { low: num(data.ph.low), high: num(data.ph.high) })}</small>
                </>
              )}
            </div>
          </div>
          <p className="muted small-note">
            {t("This is a computer estimate for {n} places near Sindhanur, not a test of your field. It does not show nitrogen, phosphorus or potassium. Do not use it to decide fertilizer.", { n: data.points })}{" "}
            {t("Source: {source}", { source: `${data.source} (${data.licence})` })}
          </p>
        </>
      )}
    </Panel>
  );
}

export default AreaSoilPanel;
