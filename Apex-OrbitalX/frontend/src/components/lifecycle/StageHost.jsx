import { Suspense, lazy } from "react";
import { STAGES } from "../../config/lifecycle";
import { useLanguage } from "../../i18n/LanguageContext";
import StageErrorBoundary from "./StageErrorBoundary";

// Each stage's code is downloaded only when the stage is first opened.
const PAGES = Object.fromEntries(STAGES.map((s) => [s.id, lazy(s.load)]));

function StageHost({ stageId, onNavigate }) {
  const { t } = useLanguage();
  const Page = PAGES[stageId];
  return (
    <StageErrorBoundary key={stageId}>
      <Suspense fallback={<p className="work muted" role="status">{t("Loading…")}</p>}>
        <Page onNavigate={onNavigate} />
      </Suspense>
    </StageErrorBoundary>
  );
}

export default StageHost;
