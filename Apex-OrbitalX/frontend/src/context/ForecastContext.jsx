import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError } from "../api";
import { useAuth } from "./AuthContext";
import { fetchSindhanurForecast } from "../lib/openMeteo";
import { assessRisks } from "../lib/weatherRisk";

// One live forecast for the whole dashboard (Home widgets + notification bell),
// fetched once per session and on "Retry", from our backend (Phase 3), which
// gets it from Open-Meteo and caches it for 30 minutes.
// state.status: "loading" | "ready" | "error". There is NO sample-data fallback.
const ForecastContext = createContext(null);

export function ForecastProvider({ children }) {
  const [state, setState] = useState({ status: "loading", data: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  const { token, expireSession } = useAuth();

  useEffect(() => {
    const controller = new AbortController();
    fetchSindhanurForecast(token, controller.signal)
      .then((data) => setState({ status: "ready", data, error: "" }))
      .catch((err) => {
        if (controller.signal.aborted) return;
        // Expired or invalid session: end it, like every other API call.
        if (err instanceof ApiError && err.status === 401) {
          expireSession();
          return;
        }
        setState({ status: "error", data: null, error: err.message || "Weather service unavailable" });
      });
    return () => controller.abort();
  }, [attempt, token, expireSession]);

  const retry = useCallback(() => {
    setState({ status: "loading", data: null, error: "" });
    setAttempt((n) => n + 1);
  }, []);

  const risks = useMemo(() => (state.data ? assessRisks(state.data.days) : []), [state.data]);
  const value = useMemo(() => ({ ...state, risks, retry }), [state, risks, retry]);

  return <ForecastContext.Provider value={value}>{children}</ForecastContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useForecast() {
  const context = useContext(ForecastContext);
  if (!context) throw new Error("useForecast must be used inside <ForecastProvider>");
  return context;
}
