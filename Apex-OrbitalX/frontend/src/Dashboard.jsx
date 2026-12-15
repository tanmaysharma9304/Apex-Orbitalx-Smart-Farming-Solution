import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "./components/layout/DashboardLayout";
import StageHost from "./components/lifecycle/StageHost";
import { findStage } from "./config/lifecycle";
import { findPage } from "./config/navigation";
import { ForecastProvider } from "./context/ForecastContext";
import { JourneyProvider } from "./context/JourneyContext";
import { useHashRoute } from "./hooks/useHashRoute";
import AdvisoryPage from "./pages/AdvisoryPage";
import ComingSoon from "./pages/ComingSoon";
import CropGroupsPage from "./pages/CropGroupsPage";
import CropGrowthPage from "./pages/CropGrowthPage";
import DroughtPage from "./pages/DroughtPage";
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
  home: Home,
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
};

function Dashboard() {
  const { page, navigate } = useHashRoute();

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
    <Page onNavigate={navigate} />
  ) : (
    <ComingSoon page={findPage(page)} onNavigate={navigate} />
  );

  // One live forecast fetch, shared by the Home widgets and the top-bar bell.
  return (
    <ForecastProvider>
      <JourneyProvider>
        <DashboardLayout
          currentPage={page}
          sideOpen={sideOpen}
          setSideOpen={setSideOpen}
          onNavigate={navigate}
        >
          {content}
        </DashboardLayout>
      </JourneyProvider>
    </ForecastProvider>
  );
}

export default Dashboard;
