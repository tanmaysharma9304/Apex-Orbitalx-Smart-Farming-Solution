import { useEffect } from "react";
import BottomNav from "../lifecycle/BottomNav";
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

  // Keyboard and screen-reader users: move into the drawer when it opens and
  // back to the button that opened it when it closes.
  useEffect(() => {
    if (!sideOpen) return undefined;
    const opener = document.activeElement;
    document.querySelector("#side button")?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, [sideOpen]);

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
        <BottomNav currentPage={currentPage} sideOpen={sideOpen} onOpenSide={() => setSideOpen(true)} onNavigate={onNavigate} />
      </div>
    </>
  );
}

export default DashboardLayout;
