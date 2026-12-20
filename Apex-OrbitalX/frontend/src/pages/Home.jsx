import JourneyPanel from "../components/lifecycle/JourneyPanel";
import PageLinks from "../components/ui/PageLinks";
import Panel from "../components/ui/Panel";
import AdvisoryPanel from "../components/widgets/AdvisoryPanel";
import CropGroupsPanel from "../components/widgets/CropGroupsPanel";
import HazardRiskPanel from "../components/widgets/HazardRiskPanel";
import HeroBanner from "../components/widgets/HeroBanner";
import NdviPanel from "../components/widgets/NdviPanel";
import SowingCalendarPanel from "../components/widgets/SowingCalendarPanel";
import WeatherForecastPanel from "../components/widgets/WeatherForecastPanel";
import YieldBaselinePanel from "../components/widgets/YieldBaselinePanel";
import { useLanguage } from "../i18n/LanguageContext";

// Step 2b: the original home layout (hero, .g2, .g3, advisory) with every
// widget labelled LIVE / ESTIMATE / GENERAL GUIDANCE / SIMULATED.
function Home({ onNavigate }) {
  const { t } = useLanguage();
  return (
    <div className="home">
      <HeroBanner />
      <div className="work">
        <JourneyPanel onNavigate={onNavigate} />
        <Panel icon="grid" title={t("Explore the app")} className="explore">
          <PageLinks ids={["monitoring", "fields", "history", "market", "finance", "features"]} onNavigate={onNavigate} />
        </Panel>
        <div className="g2">
          <CropGroupsPanel onNavigate={onNavigate} />
          <HazardRiskPanel onNavigate={onNavigate} />
        </div>
        <div className="g3">
          <SowingCalendarPanel onNavigate={onNavigate} />
          <WeatherForecastPanel />
          <NdviPanel />
        </div>
        <YieldBaselinePanel />
        <AdvisoryPanel onNavigate={onNavigate} />
      </div>
    </div>
  );
}

export default Home;
