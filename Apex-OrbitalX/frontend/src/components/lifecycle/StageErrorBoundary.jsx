import { Component } from "react";
import { useLanguage } from "../../i18n/LanguageContext";

function StageError() {
  const { t } = useLanguage();
  return (
    <div className="work">
      <section className="panel widget-err" role="alert">
        <p>{t("This step could not be opened. The rest of the app still works.")}</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>{t("Reload")}</button>
      </section>
    </div>
  );
}

// Keeps a fault in one stage (or a failed download of its code) inside that stage.
class StageErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <StageError /> : this.props.children;
  }
}

export default StageErrorBoundary;
