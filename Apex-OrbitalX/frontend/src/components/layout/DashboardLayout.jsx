import { useEffect } from "react";
import IconSprite from "../ui/IconSprite";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

// Page frame from the original: .app grid = [.side | .main[.top, #view]].
function DashboardLayout({ currentPage, sideOpen, setSideOpen, onNavigate, children }) {
  // Escape closes the mobile drawer (as in the original).
  useEffect(() => {
    if (!sideOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSideOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [sideOpen, setSideOpen]);

  return (
    <>
      <IconSprite />
      <div className="app" id="app">
        <Sidebar currentPage={currentPage} open={sideOpen} onNavigate={onNavigate} />
        <div
          className={`scrim${sideOpen ? " on" : ""}`}
          onClick={() => setSideOpen(false)}
          aria-hidden="true"
        />
        <div className="main">
          <TopBar sideOpen={sideOpen} onOpenSide={() => setSideOpen(true)} onNavigate={onNavigate} />
          <main id="view">{children}</main>
        </div>
      </div>
    </>
  );
}

export default DashboardLayout;
