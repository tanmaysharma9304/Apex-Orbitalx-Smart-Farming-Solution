import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import FieldBar from "./components/farm/FieldBar";
import DashboardLayout from "./components/layout/DashboardLayout";
import StageErrorBoundary from "./components/lifecycle/StageErrorBoundary";
import StageHost from "./components/lifecycle/StageHost";
import { findStage } from "./config/lifecycle";
import { findPage } from "./config/navigation";
import { FarmProvider } from "./context/FarmContext";
import { FieldsProvider } from "./context/FieldsContext";
import { ForecastProvider } from "./context/ForecastContext";
import { JourneyProvider } from "./context/JourneyContext";
import { useHashRoute } from "./hooks/useHashRoute";
import { useLanguage } from "./i18n/LanguageContext";
import AdvisoryPage from "./pages/AdvisoryPage";
import ComingSoon from "./pages/ComingSoon";
import CropGroupsPage from "./pages/CropGroupsPage";
import CropGrowthPage from "./pages/CropGrowthPage";
import DailyPage from "./pages/DailyPage";
import DroughtPage from "./pages/DroughtPage";
import FarmerHome from "./pages/FarmerHome";
import HandbookPage from "./pages/HandbookPage";
import HazardsPage from "./pages/HazardsPage";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import ProfitPage from "./pages/ProfitPage";
import SchemesPage from "./pages/SchemesPage";
import Settings from "./pages/Settings";
import SoilHealthPage from "./pages/SoilHealthPage";
import TodayPage from "./pages/TodayPage";
import WeatherPage from "./pages/WeatherPage";

// Implemented pages. Anything else in config/navigation.js shows <ComingSoon/>.
const PAGES = {
  home: FarmerHome,
  overview: Home,
  daily: DailyPage,
  advisory: AdvisoryPage,
  crops: CropGroupsPage,
  drought: DroughtPage,
  growth: CropGrowthPage,
  handbook: HandbookPage,
  hazards: HazardsPage,
  profit: ProfitPage,
  schemes: SchemesPage,
  soil: SoilHealthPage,
  today: TodayPage,
  weather: WeatherPage,
  settings: Settings,
  profile: Profile,
  // Downloaded only when they are first opened.
  farm: lazy(() => import("./pages/MyFarmPage")),
  recommend: lazy(() => import("./pages/RecommendPage")),
  alerts: lazy(() => import("./pages/AlertsPage")),
  types: lazy(() => import("./pages/CropTypesPage")),
  post: lazy(() => import("./pages/PostProcessingPage")),
  more: lazy(() => import("./pages/MorePage")),
  ai: lazy(() => import("./pages/AiPage")),
  features: lazy(() => import("./pages/FeaturesPage")),
  fields: lazy(() => import("./pages/FieldsPage")),
  finance: lazy(() => import("./pages/FinancePage")),
  history: lazy(() => import("./pages/HistoryPage")),
  market: lazy(() => import("./pages/MarketPage")),
  monitoring: lazy(() => import("./pages/MonitoringPage")),
  satellite: lazy(() => import("./pages/SatellitePage")),
  wildlife: lazy(() => import("./pages/WildlifePage")),
};

// Downloaded after the page, so it does not slow the first screen.
const Assistant = lazy(() => import("./components/assistant/Assistant"));

// Pages about one field show the field switcher, like all step pages. Home has its own.
const FIELD_PAGES = ["farm", "recommend", "daily", "today", "growth", "soil", "profit", "finance", "history"];

function Dashboard() {
  const { page, navigate } = useHashRoute();
  const { t } = useLanguage();

  // The mobile drawer remembers which page it was opened on, so it closes
  // automatically whenever the page changes (menu click, link, Back button).
  const [sideOpenOn, setSideOpenOn] = useState(null);
  const sideOpen = sideOpenOn === page;
  const setSideOpen = useCallback((open) => setSideOpenOn(open ? page : null), [page]);

  // Like the original go(): start each page at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);

  const Page = PAGES[page];
  const content = findStage(page) ? (
    <StageHost stageId={page} onNavigate={navigate} />
  ) : Page ? (
    <StageErrorBoundary key={page}>
      <Suspense fallback={<p className="work muted" role="status">{t("Loading…")}</p>}>
        <Page onNavigate={navigate} />
      </Suspense>
    </StageErrorBoundary>
  ) : (
    <ComingSoon page={findPage(page)} onNavigate={navigate} />
  );

  // One live forecast fetch, shared by the Home widgets and the top-bar bell.
  return (
    <ForecastProvider>
      <FieldsProvider>
        <JourneyProvider>
          <FarmProvider>
            <DashboardLayout
              currentPage={page}
              sideOpen={sideOpen}
              setSideOpen={setSideOpen}
              onNavigate={navigate}
            >
              {(FIELD_PAGES.includes(page) || findStage(page)) && <FieldBar canAdd={page === "farm"} onNavigate={navigate} />}
              {content}
            </DashboardLayout>
            <Suspense fallback={null}><Assistant hidden={sideOpen} /></Suspense>
          </FarmProvider>
        </JourneyProvider>
      </FieldsProvider>
    </ForecastProvider>
  );
}

export default Dashboard;
