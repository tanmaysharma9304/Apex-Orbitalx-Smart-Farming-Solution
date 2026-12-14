import { useLanguage } from "../../i18n/LanguageContext";

// Loading / error wrapper for widgets that need the live forecast.
// On error it offers Retry and never substitutes sample data.
function WidgetStatus({ status, error, onRetry, children }) {
  const { t } = useLanguage();
  if (status === "loading") {
    return <p className="muted widget-msg" role="status">{t("Loading live forecast for Sindhanur…")}</p>;
  }
  if (status === "error") {
    return (
      <div className="widget-msg widget-err" role="alert">
        <p>
          {t("Live weather is unavailable right now.")}
          {error && error !== "Live weather is unavailable right now." && <span className="muted"> ({error})</span>}
        </p>
        <button type="button" className="btn ghost" onClick={onRetry}>{t("Retry")}</button>
      </div>
    );
  }
  return children;
}

export default WidgetStatus;
